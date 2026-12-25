<?php

declare(strict_types=1);

namespace Krag\Pagepoke;

/**
 * A link remembers what it points to, never the address: page:home, page:home#plans, part:plans, email or url:https://...
 * js/node/links.mjs does the same for Node.
 */
final class Links
{
    public static function safe(string $text): string
    {
        return htmlspecialchars($text, ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML5, 'UTF-8');
    }

    /** An address that is safe to put in href. */
    public static function good(string $url): bool
    {
        return preg_match('~^(https?://[^\s"<>]+|mailto:[^\s"<>]+|tel:[+\d][\d -]*|#[\w-]+|/(?!/)[^\s"<>]*)$~iD', $url) === 1;
    }

    /** @return array{page: string, part: ?string}|null */
    public static function split(string $to): ?array
    {
        return preg_match('/^page:([a-z0-9]{1,20})(?:#([a-zA-Z]+))?$/D', $to, $m) ? ['page' => $m[1], 'part' => $m[2] ?? null] : null;
    }

    /** @param array<string, string> $parts */
    public static function goodTarget(mixed $to, array $parts): bool
    {
        if (! is_string($to) || strlen($to) >= 500) {
            return false;
        }
        if ($to === 'email') {
            return true;
        }
        if (str_starts_with($to, 'part:')) {
            return isset($parts[substr($to, 5)]);
        }
        if (preg_match('~^url:https?://~i', $to)) {
            return self::good(substr($to, 4));
        }
        $own = self::split($to);

        return $own && ($own['part'] === null || isset($parts[$own['part']]));
    }

    /**
     * The address to use now. "gone" means it points to something visitors can't see.
     *
     * @param array{email: string, parts: array<string, string>, pages: array<string, array{address: string, draft: bool, shown: list<string>}>} $places
     * @return array{href: string, gone: bool}
     */
    public static function place(string $to, array $places, string $here): array
    {
        if ($to === 'email') {
            return ['href' => 'mailto:'.$places['email'], 'gone' => false];
        }
        if (str_starts_with($to, 'url:')) {
            return ['href' => substr($to, 4), 'gone' => false];
        }
        $own = str_starts_with($to, 'part:') ? ['page' => $here, 'part' => substr($to, 5)] : self::split($to);
        $page = $places['pages'][$own['page'] ?? ''] ?? null;
        if (! $page) {
            return ['href' => '/', 'gone' => true];
        }
        $part = $own['part'];
        $hash = $part !== null ? '#'.($places['parts'][$part] ?? $part) : '';

        return [
            'href' => $own['page'] === $here && $hash !== '' ? $hash : $page['address'].$hash,
            'gone' => ($page['draft'] && $own['page'] !== $here) || ($part !== null && ! in_array($part, $page['shown'], true)),
        ];
    }

    /**
     * Bold, italic and links, written as **bold**, *italic* and [words](https://address). Everything else is shown as plain text.
     *
     * @param ?callable(string): ?string $find gives the address of one of our own pages, or null when visitors can't see it
     */
    public static function rich(string $text, ?callable $find = null): string
    {
        $kept = [];
        $keep = function (string $html) use (&$kept): string {
            $kept[] = $html;

            return "\0".(count($kept) - 1)."\0";
        };
        $s = preg_replace_callback('/\\\\([\\\\*[\]()])/', fn ($m) => $keep($m[1]), str_replace("\0", '', $text));
        $s = self::safe((string) $s);
        $s = preg_replace_callback('/\[([^\][]+)\]\(([^()\s]+)\)/', function (array $m) use ($keep, $find): string {
            $href = self::split($m[2]) ? ($find ? $find($m[2]) : null) : html_entity_decode($m[2], ENT_QUOTES | ENT_HTML5, 'UTF-8');
            if ($href === null) {
                return $m[1];
            }

            return self::good($href) ? $keep('<a href="'.self::safe($href).'">').$m[1].$keep('</a>') : $m[0];
        }, $s);
        $s = preg_replace(['/\*\*([^*]+)\*\*/', '/\*([^*]+)\*/'], ['<strong>$1</strong>', '<em>$1</em>'], (string) $s);

        return (string) preg_replace_callback("/\0(\d+)\0/", fn ($m) => $kept[(int) $m[1]], (string) $s);
    }
}
