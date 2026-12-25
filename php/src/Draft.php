<?php

declare(strict_types=1);

namespace Krag\Pagepoke;

/**
 * The content as it is now, plus the changes that are about to be saved.
 *
 * @internal
 */
final class Draft
{
    /** @var array<string, array<string, mixed>|null> null is a deleted page */
    public array $docs = [];

    /** @var array<string, true> */
    public array $touched = [];

    /** @param array<string, string> $files */
    public function __construct(array $files)
    {
        foreach ($files as $name => $text) {
            $doc = json_decode($text, true);
            $this->docs[$name] = is_array($doc) ? $doc : throw new \RuntimeException("content/$name is not valid JSON.");
        }
    }

    /** @return list<string> */
    public function ids(): array
    {
        return array_values(array_map(fn ($f) => substr($f, 6, -5), array_filter(array_keys($this->docs), fn ($f) => str_starts_with($f, 'pages/') && $this->docs[$f] !== null)));
    }

    /** @return array<string, mixed> */
    public function page(string $id): array
    {
        return $this->docs["pages/$id.json"] ?? throw new EditError('That page is not here any more. Reload and try again.');
    }

    /** Every link on the site. Return a string to change where it goes.
     * @param callable(string, array{id: ?string, words: string}): ?string $each */
    public function links(callable $each): void
    {
        foreach ($this->docs as $file => $doc) {
            if ($doc === null) {
                continue;
            }
            $id = $file === 'site.json' ? null : substr($file, 6, -5);
            $new = self::walk($doc, $id, $each);
            if ($new !== $doc) {
                $this->docs[$file] = $new;
                $this->touched[$file] = true;
            }
        }
    }

    /** @param array<array-key, mixed> $node
     * @return array<array-key, mixed> */
    private static function walk(array $node, ?string $id, callable $each): array
    {
        foreach ($node as $key => $value) {
            if (is_array($value)) {
                $node[$key] = self::walk($value, $id, $each);
            } elseif (is_string($value) && Site::isLink($key)) {
                // The words of "buttonTo" are in "button", and the words of "to" are in "label".
                $words = $node[$key === 'to' ? 'label' : substr($key, 0, -2)] ?? '';
                $node[$key] = $each($value, ['id' => $id, 'words' => is_string($words) ? $words : '']) ?? $value;
            } elseif (is_string($value) && $key === 'text') {
                $node[$key] = preg_replace_callback(Site::RICH_LINK, fn ($m) => Links::split($m[2]) && ($next = $each($m[2], ['id' => $id, 'words' => 'a link in a text'])) ? $m[1].$next.$m[3] : $m[0], $value);
            }
        }

        return $node;
    }
}
