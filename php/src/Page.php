<?php

declare(strict_types=1);

namespace Krag\Pagepoke;

/**
 * One page, for use in a view. Every method gives finished HTML, and the marks are there only for people who may edit.
 *
 *     <h1<?= $page->edit('hero.title') ?>><?= $page->text('hero.title') ?></h1>
 */
final class Page
{
    /** @var array<string, mixed> */
    public readonly array $site;

    /** @var array{email: string, parts: array<string, string>, pages: array<string, array{address: string, draft: bool, shown: list<string>}>} */
    private readonly array $places;

    /** @param array<string, mixed> $data */
    public function __construct(private readonly Editor $editor, public readonly string $id, public readonly array $data)
    {
        $this->site = $editor->site->all()['site'];
        $this->places = $editor->site->places();
    }

    /** The raw value, from the page or from the site. Not cleaned for HTML. */
    public function get(string $where): mixed
    {
        $steps = explode('.', $where);
        $node = array_key_exists($steps[0], $this->data) ? $this->data : $this->site;
        foreach ($steps as $step) {
            $node = is_array($node) ? $node[$step] ?? null : null;
        }

        return $node;
    }

    /** @return array<array-key, string> the places of each block in a list: "team.people.0", "team.people.1" */
    public function each(string $where): array
    {
        return array_map(fn ($i) => "$where.$i", array_keys((array) $this->get($where)));
    }

    public function text(string $where): string
    {
        $value = $this->get($where);

        return is_scalar($value) ? Links::safe((string) $value) : '';
    }

    /** A longer text with bold, italic and links. Use editRich() on the same tag. */
    public function rich(string $where): string
    {
        $value = $this->get($where);

        return Links::rich(is_scalar($value) ? (string) $value : '', $this->find(...));
    }

    /** The parts to show, in order. Those that can't be moved come last. @return list<string> */
    public function parts(): array
    {
        $all = array_unique([...($this->data['order'] ?? []), ...array_keys($this->places['parts'])]);

        return array_values(array_filter($all, fn ($p) => in_array($p, $this->places['pages'][$this->id]['shown'], true)));
    }

    /** The address of a button. It opens the email when visitors can't see its target. */
    public function href(string $where): string
    {
        return Links::safe($this->find((string) $this->get($where)) ?? 'mailto:'.$this->places['email']);
    }

    /** The menu, without words that lead to something visitors can't see.
     * @return list<array{at: string, label: string, href: string, current: bool, gone: bool}> */
    public function menu(): array
    {
        $out = [];
        foreach ($this->site['nav'] ?? [] as $i => $word) {
            $to = Links::place($word['to'], $this->places, $this->id);
            if (! $to['gone'] || $this->editor->allowed()) {
                $out[] = ['at' => "nav.$i", 'label' => Links::safe($word['label']), 'href' => Links::safe($to['href']), 'current' => $word['to'] === "page:$this->id", 'gone' => $to['gone']];
            }
        }

        return $out;
    }

    /* ---------- marks ---------- */

    /** Text that can be typed over. */
    public function edit(string $where): string
    {
        return $this->mark('edit', $where);
    }

    /** Text that may have bold, italic and links. */
    public function editRich(string $where): string
    {
        return $this->mark('edit', $where).($this->editor->allowed() ? ' data-rich' : '');
    }

    /** A block that can be moved, copied or deleted. */
    public function item(string $where): string
    {
        return $this->mark('item', $where);
    }

    public function photo(string $where): string
    {
        return $this->mark('photo', $where);
    }

    /** A section that can be moved or hidden. It also gets the id its links use. */
    public function part(string $name): string
    {
        return ' id="'.Links::safe($this->places['parts'][$name] ?? $name).'"'.$this->mark('part', $name);
    }

    /** A link: its address, and a list to choose where it goes. */
    public function link(string $where): string
    {
        return ' href="'.$this->href($where).'"'.$this->mark('goes', $where).$this->mark('to', (string) $this->get($where));
    }

    /** For the html tag: the colours, and the hidden name of the page. */
    public function html(): string
    {
        $css = '';
        foreach ($this->editor->site->config['look'] as $name => $rule) {
            $value = $this->site['look'][$name] ?? '';
            if (isset($rule['css']) && preg_match('/^#[0-9a-f]{6}$/Di', (string) $value)) {
                $css .= "{$rule['css']}:$value;";
            }
        }

        return ($css !== '' ? ' style="'.Links::safe($css).'"' : '').$this->mark('page', $this->id);
    }

    /** Before </body>: the editor, for people who may use it. */
    public function script(): string
    {
        return $this->editor->allowed() ? '<script type="module" src="'.Links::safe($this->editor->path).'/pagepoke.js"></script>' : '';
    }

    private function mark(string $name, string $value): string
    {
        return $this->editor->allowed() ? " data-$name=\"".Links::safe($value).'"' : '';
    }

    private function find(string $to): ?string
    {
        $place = Links::place($to, $this->places, $this->id);

        return $place['gone'] && ! $this->editor->allowed() ? null : $place['href'];
    }
}
