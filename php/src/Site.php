<?php

declare(strict_types=1);

namespace Krag\Pagepoke;

/**
 * Reads and changes content/site.json and content/pages.
 * js/node/site.mjs does the same for Node. tests/cases.json runs on both, so change them together.
 */
class Site
{
    public const RICH_LINK = '/(\]\()([^()\s]+)(\))/';

    private const ADDRESS = '~^/[a-z0-9]+(-[a-z0-9]+)*(/[a-z0-9]+(-[a-z0-9]+)*){0,2}$~D';

    // What only the panels may change.
    private const KEPT = ['look', 'order', 'address', 'old', 'draft'];

    private const UNDO = 40;

    /** @var array<string, mixed> */
    public readonly array $config;

    public readonly string $content;

    private readonly string $photos;

    /** @var ?array<string, string> */
    private ?array $cache = null;

    /**
     * @param string $content the folder with site.json and pages. Keep it outside the public folder.
     * @param string $public the folder visitors can open. Photos go in "photos" there.
     * @param array<string, mixed>|string $config the settings, or the file they are in
     */
    public function __construct(string $content, string $public, array|string $config)
    {
        if (is_string($config)) {
            $config = json_decode((string) file_get_contents($config), true, 32, JSON_THROW_ON_ERROR);
        }
        $this->config = $config + ['parts' => [], 'look' => [], 'fields' => [], 'switches' => [], 'reserved' => []];
        $this->content = rtrim($content, '/');
        $this->photos = rtrim($public, '/').'/photos';
    }

    public static function isLink(int|string $key): bool
    {
        return is_string($key) && preg_match('/^(to|[a-z]\w*To)$/D', $key) === 1;
    }

    /** @return array<string, string> */
    public function read(): array
    {
        if ($this->cache !== null) {
            return $this->cache;
        }
        $files = ['site.json' => $this->content.'/site.json'];
        foreach (glob($this->content.'/pages/*.json') ?: [] as $file) {
            if (preg_match('/^[a-z0-9]{1,20}\.json$/D', basename($file))) {
                $files['pages/'.basename($file)] = $file;
            }
        }

        return $this->cache = array_map(fn ($f) => ($text = @file_get_contents($f)) === false ? throw new \RuntimeException("Can't read $f.") : $text, $files);
    }

    /** @return array<string, array<string, mixed>> everything, ready to show: "site" and each page by its hidden name */
    public function all(): array
    {
        $all = [];
        foreach ((new Draft($this->read()))->docs as $file => $doc) {
            $all[$file === 'site.json' ? 'site' : substr($file, 6, -5)] = (array) $doc;
        }

        return $all;
    }

    /** Old addresses and where they lead now, like ["/fares" => "/prices"].
     * @return array<string, string> */
    public function forwards(): array
    {
        $out = [];
        foreach ($this->all() as $id => $page) {
            if ($id !== 'site' && empty($page['draft'])) {
                foreach ($page['old'] ?? [] as $old) {
                    $out[$old] = $page['address'];
                }
            }
        }

        return $out;
    }

    /** @return array{email: string, parts: array<string, string>, pages: array<string, array{address: string, draft: bool, shown: list<string>}>} */
    public function places(): array
    {
        $all = $this->all();
        $pages = [];
        foreach ($all as $id => $page) {
            if ($id !== 'site') {
                $shown = array_values(array_filter(array_keys($this->config['parts']), fn ($p) => isset($page[$p]) && ($page[$p]['visible'] ?? true) !== false));
                $pages[$id] = ['address' => $page['address'], 'draft' => ! empty($page['draft']), 'shown' => $shown];
            }
        }

        return ['email' => (string) ($all['site']['email'] ?? ''), 'parts' => $this->config['parts'], 'pages' => $pages];
    }

    /** @param mixed $request what the browser part sent
     * @return array<string, mixed> */
    public function change(mixed $request): array
    {
        $request = is_array($request) ? $request : [];
        $id = $request['page'] ?? 'home';
        if (! is_string($id) || ! preg_match('/^[a-z0-9]{1,20}$/D', $id)) {
            $this->no('That page is not valid.');
        }
        $lock = fopen($this->content.'/.lock', 'c');
        if (! $lock || ! flock($lock, LOCK_EX)) {
            throw new \RuntimeException("Can't write in {$this->content}.");
        }
        try {
            $this->cache = null;
            $files = $this->read();
            // Two people, or two tabs: never change something that isn't what they saw.
            if (! empty($request['version']) && $request['version'] !== $this->version()) {
                throw new Behind('The site was changed somewhere else. Reload to see it.');
            }
            $op = $request['op'] ?? null;
            if ($op === 'undo' || $op === 'redo') {
                return $this->back($op, $id);
            }
            $draft = new Draft($files);
            $draft->page($id); // the page must exist
            $ops = ['text', 'to', 'look', 'switch', 'show', 'move', 'copy', 'delete', 'photo', 'addPage', 'address', 'forget', 'publish', 'menu', 'deletePage'];
            if (! in_array($op, $ops, true)) {
                $this->no('Unknown change.');
            }
            $result = $this->{'do'.ucfirst($op)}($draft, $id, $request['where'] ?? null, $request['value'] ?? null, $request['to'] ?? null);
            $before = $after = [];
            foreach (array_keys($draft->touched) as $file) {
                $after[$file] = $draft->docs[$file] === null ? null : json_encode($draft->docs[$file], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)."\n";
                $before[$file] = $files[$file] ?? null;
            }
            if ($after) {
                $this->write($after);
                $past = $this->past();
                $past['done'] = array_slice([...$past['done'], ['before' => $before, 'after' => $after]], -self::UNDO);
                $past['undone'] = [];
                $this->remember($past);
            }

            return ['at' => $this->at($result['go'] ?? $id, [])] + $result + $this->after();
        } finally {
            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }

    /** What the panels need to know.
     * @return array<string, mixed> */
    public function state(string $id = 'home'): array
    {
        $all = $this->all();
        $site = $all['site'];
        unset($all['site']);
        $id = isset($all[$id]) ? $id : 'home';
        $page = $all[$id];
        uksort($all, fn ($a, $b) => ($b === 'home') <=> ($a === 'home') ?: strcasecmp($all[$a]['name'], $all[$b]['name']));
        $parts = function (array $p): array {
            $names = array_filter(array_unique([...($p['order'] ?? []), ...array_keys($this->config['parts'])]), fn ($n) => isset($p[$n]));

            return array_values(array_map(fn ($n) => ['name' => $n, 'title' => $p[$n]['title'] ?? $n, 'visible' => ($p[$n]['visible'] ?? true) !== false, 'moves' => in_array($n, $p['order'] ?? [], true)], $names));
        };
        $links = [];
        (new Draft($this->read()))->links(function (string $to, array $from) use ($id, $all, &$links): ?string {
            if ((Links::split($to)['page'] ?? null) === $id && $from['id'] !== $id) {
                $links[] = ['words' => $from['words'], 'on' => $from['id'] !== null ? $all[$from['id']]['name'] : 'the menu'];
            }

            return null;
        });
        $twin = function (string $key) use ($all, $id, $page): ?string {
            foreach ($all as $other => $p) {
                if ((string) $other !== $id && ($page[$key] ?? '') !== '' && ($p[$key] ?? '') === $page[$key]) {
                    return $p['name'];
                }
            }

            return null;
        };
        $value = fn (string $where) => array_reduce(explode('.', $where), fn ($v, $k) => is_array($v) ? $v[$k] ?? null : null, $site) ?? '';

        return [
            'id' => $id,
            'parts' => $parts($page),
            'pages' => array_map(fn ($i, $p) => ['id' => (string) $i, 'name' => $p['name'], 'address' => $p['address'], 'at' => $p['address'], 'draft' => ! empty($p['draft']), 'parts' => $parts($p)], array_keys($all), $all),
            'look' => array_map(fn ($name, $o) => ['name' => $name] + $o + ['value' => $site['look'][$name] ?? null], array_keys($this->config['look']), $this->config['look']),
            'page' => ['name' => $page['name'], 'address' => $page['address'], 'title' => $page['title'], 'description' => $page['description'] ?? '', 'draft' => ! empty($page['draft']), 'old' => $page['old'] ?? [], 'inMenu' => in_array("page:$id", array_column($site['nav'] ?? [], 'to'), true)],
            'twins' => array_filter(['title' => $twin('title'), 'description' => $twin('description')]) ?: new \stdClass,
            'links' => $links,
            'fields' => array_map(fn ($name, $o) => ['name' => $name, 'label' => $o['label'], 'value' => $value($name)], array_keys($this->config['fields']), $this->config['fields']),
            'switches' => array_map(fn ($name, $label) => ['name' => $name, 'label' => $label, 'value' => ! empty($site[$name])], array_keys($this->config['switches']), $this->config['switches']),
            'menu' => is_array($site['nav'] ?? null),
        ] + $this->after();
    }

    /* ---------- saving ---------- */

    private function no(string $why): never
    {
        throw new EditError($why);
    }

    private function version(): string
    {
        return substr(hash('sha256', serialize($this->read())), 0, 16);
    }

    /** @return array{undo: bool, redo: bool, version: string} */
    private function after(): array
    {
        $past = $this->past();

        return ['undo' => (bool) $past['done'], 'redo' => (bool) $past['undone'], 'version' => $this->version()];
    }

    /** @param array<string, ?string> $files */
    private function write(array $files): void
    {
        foreach ($files as $name => $text) {
            $file = "$this->content/$name";
            if ($text === null) {
                @unlink($file);
            } elseif (file_put_contents("$file.new", $text) !== strlen($text) || ! rename("$file.new", $file)) {
                throw new \RuntimeException("Can't write $file.");
            }
        }
        $this->cache = null;
    }

    /** @return array{done: list<array<string, array<string, ?string>>>, undone: list<array<string, array<string, ?string>>>} */
    private function past(): array
    {
        $past = json_decode((string) @file_get_contents("$this->content/.history.json"), true);

        return is_array($past) && isset($past['done'], $past['undone']) ? $past : ['done' => [], 'undone' => []];
    }

    /** @param array<string, mixed> $past */
    private function remember(array $past): void
    {
        file_put_contents("$this->content/.history.json.new", json_encode($past, JSON_THROW_ON_ERROR));
        rename("$this->content/.history.json.new", "$this->content/.history.json");
    }

    /** @return array<string, mixed> */
    private function back(string $op, string $id): array
    {
        $past = $this->past();
        [$from, $into, $side, $other] = $op === 'undo' ? ['done', 'undone', 'before', 'after'] : ['undone', 'done', 'after', 'before'];
        $last = array_pop($past[$from]) ?? $this->no("There is nothing to $op.");
        $now = $this->read();
        foreach ($last[$other] as $file => $text) {
            if (($now[$file] ?? null) !== $text) {
                $this->remember(['done' => [], 'undone' => []]);
                $this->no("Something else changed these files, so $op can’t be used here.");
            }
        }
        $past[$into][] = $last;
        $this->write($last[$side]);
        $this->remember($past);

        return ['at' => $this->at($id, array_keys($last[$side]))] + $this->after();
    }

    /** Where the editor should be after a change: the same page, or the one that changed.
     * @param list<string> $changed */
    private function at(string $id, array $changed): string
    {
        $files = $this->read();
        $mine = "pages/$id.json";
        $pages = array_values(array_filter($changed, fn ($f) => str_starts_with($f, 'pages/')));
        $stay = isset($files[$mine]) && (! $pages || in_array($mine, $pages, true) || in_array('site.json', $changed, true));
        $file = $stay ? $mine : (array_values(array_filter($pages, fn ($f) => isset($files[$f])))[0] ?? 'pages/home.json');

        return (string) json_decode($files[$file], true)['address'];
    }

    /* ---------- finding a place ---------- */

    /**
     * Turns "team.people.0.name" into steps, and only accepts places that exist.
     *
     * @return array{0: string, 1: list<int|string>, 2: mixed} the file, the steps and what is there now
     */
    private function find(Draft $draft, string $id, mixed $where): array
    {
        if (! is_string($where) || ! preg_match('/^[a-zA-Z]+(\.([a-zA-Z]+|\d{1,3}))*$/D', $where)) {
            $this->no('That place on the page is not valid.');
        }
        $steps = array_map(fn ($s) => ctype_digit($s) ? (int) $s : $s, explode('.', $where));
        $file = array_key_exists($steps[0], $draft->page($id)) ? "pages/$id.json" : 'site.json';
        $node = $draft->docs[$file];
        foreach ($steps as $step) {
            if (! is_array($node) || ! array_key_exists($step, $node)) {
                $this->no('That part is not on the page any more. Reload and try again.');
            }
            $node = $node[$step];
        }

        return [$file, $steps, $node];
    }

    /** @param list<int|string> $steps */
    private function set(Draft $draft, string $file, array $steps, mixed $value): void
    {
        $node = &$draft->docs[$file];
        foreach ($steps as $step) {
            $node = &$node[$step];
        }
        $node = $value;
        $draft->touched[$file] = true;
    }

    /** @param list<int|string> $steps
     * @return array{0: list<mixed>, 1: int} */
    private function list(Draft $draft, string $file, array $steps, string $why): array
    {
        $at = array_pop($steps);
        $node = $draft->docs[$file];
        foreach ($steps as $step) {
            $node = $node[$step];
        }

        return is_int($at) && is_array($node) && array_is_list($node) ? [$node, $at] : $this->no($why);
    }

    private function clean(mixed $value): string
    {
        return trim((string) preg_replace('/[\s\p{Z}\x{FEFF}]+/u', ' ', is_scalar($value) ? (string) $value : ''));
    }

    private function longer(string $text, int $most): bool
    {
        return ! preg_match('/^.{0,'.$most.'}$/Dus', $text);
    }

    private function slug(string $words): string
    {
        if (class_exists(\Normalizer::class)) {
            $words = (string) preg_replace('/[\x{0300}-\x{036f}]/u', '', (string) \Normalizer::normalize($words, \Normalizer::FORM_KD));
        }
        $words = (string) preg_replace('~[^a-z0-9/]+~', '-', strtolower($words));

        return implode('/', array_filter(array_map(fn ($s) => trim($s, '-'), explode('/', $words)), fn ($s) => $s !== ''));
    }

    private function reserved(string $name): bool
    {
        return in_array($name, ['404', 'photos', ...$this->config['reserved']], true);
    }

    private static function light(string $hex): float
    {
        [$r, $g, $b] = array_map(function (string $two): float {
            $c = hexdec($two) / 255;

            return $c <= 0.04045 ? $c / 12.92 : (($c + 0.055) / 1.055) ** 2.4;
        }, str_split(substr($hex, 1), 2));

        return 0.2126 * $r + 0.7152 * $g + 0.0722 * $b;
    }

    /* ---------- one change each ---------- */

    /** @return array<string, mixed> */
    private function doText(Draft $draft, string $id, mixed $where, mixed $value): array
    {
        [$file, $steps, $now] = $this->find($draft, $id, $where);
        if (is_array($now) || is_bool($now)) {
            $this->no('Only text can be typed over.');
        }
        $text = $this->clean($value);
        if (self::isLink(end($steps))) {
            $this->no('Choose where a link goes from the list.');
        }
        if (in_array($steps[0], self::KEPT, true)) {
            $this->no('Use the panels for that.');
        }
        $rule = $file === 'site.json' ? $this->config['fields'][$where] ?? [] : [];
        if ($text === '' && empty($rule['optional'])) {
            $this->no($where === 'description' ? 'Google needs a description of this page.' : 'Text can’t be empty. Delete the block instead.');
        }
        $kind = $rule['kind'] ?? '';
        if ($text !== '' && $kind === 'https' && ! preg_match('~^https://[^\s]+$~D', $text)) {
            $this->no('Write a full address that starts with https://');
        }
        if ($kind === 'email' && ! preg_match('/^[^\s@]+@[^\s@]+\.[^\s@]+$/D', $text)) {
            $this->no('That email address isn’t right.');
        }
        if ($this->longer($text, $where === 'name' ? 60 : 1000)) {
            $this->no('That text is too long.');
        }
        if (end($steps) === 'text') {
            $text = $this->ownLinks($draft, $text);
        }
        $this->set($draft, $file, $steps, $text);

        return ['text' => $text];
    }

    /** People may type or pick one of our own addresses in a text. Keep the page instead, so the link survives a new address. */
    private function ownLinks(Draft $draft, string $text): string
    {
        return (string) preg_replace_callback(self::RICH_LINK, function (array $m) use ($draft): string {
            if ($m[2][0] !== '/' || preg_match('/\.\w+$/D', $m[2])) {
                return $m[0];
            }
            [$where, $hash] = explode('#', $m[2], 2) + [1 => ''];
            $address = rtrim($where, '/') ?: '/';
            $found = null;
            foreach (['address', 'old'] as $key) {
                foreach ($draft->ids() as $id) {
                    if ($found === null && in_array($address, (array) ($draft->page($id)[$key] ?? []), true)) {
                        $found = $id;
                    }
                }
            }
            if ($found === null) {
                $this->no("There is no page at $address");
            }
            $part = array_search($hash, $this->config['parts'], true);

            return $m[1]."page:$found".($part !== false ? "#$part" : '').$m[3];
        }, $text);
    }

    /** @return array<string, mixed> */
    private function doTo(Draft $draft, string $id, mixed $where, mixed $value): array
    {
        [$file, $steps] = $this->find($draft, $id, $where);
        if (! self::isLink(end($steps))) {
            $this->no('That isn’t a link.');
        }
        if (! Links::goodTarget($value, $this->config['parts']) || ($steps[0] === 'nav' && str_starts_with($value, 'part:'))) {
            $this->no('That isn’t a place a link can go. A web address starts with https://');
        }
        $own = Links::split($value);
        if ($own && ! in_array($own['page'], $draft->ids(), true)) {
            $this->no('That page is not here any more.');
        }
        $this->set($draft, $file, $steps, $value);

        return [];
    }

    /** @return array<string, mixed> */
    private function doLook(Draft $draft, string $id, mixed $where, mixed $value): array
    {
        [$file, $steps] = $this->find($draft, $id, $where);
        $rule = $steps[0] === 'look' && count($steps) === 2 ? $this->config['look'][$steps[1]] ?? null : null;
        if (! $rule) {
            $this->no('Unknown change.');
        }
        if (isset($rule['choices'])) {
            if (! is_string($value) || ! isset($rule['choices'][$value])) {
                $this->no('That choice isn’t here.');
            }
        } else {
            if (! is_string($value) || ! preg_match('/^#[0-9a-f]{6}$/Di', $value)) {
                $this->no('That isn’t a colour.');
            }
            // "text" is the colour of the words that stand on this one.
            [$a, $b] = isset($rule['text']) ? [self::light($value), self::light($rule['text'])] : [1, 0];
            if ((max($a, $b) + 0.05) / (min($a, $b) + 0.05) < 4.5) {
                $this->no('The text on that colour would be hard to read.');
            }
        }
        $this->set($draft, $file, $steps, $value);

        return [];
    }

    /** @return array<string, mixed> */
    private function doSwitch(Draft $draft, string $id, mixed $where, mixed $value): array
    {
        if (! is_bool($value)) {
            $this->no('That is only on or off.');
        }
        if (! is_string($where) || ! isset($this->config['switches'][$where])) {
            $this->no('Unknown change.');
        }
        $this->set($draft, 'site.json', [$where], $value);

        return [];
    }

    /** @return array<string, mixed> */
    private function doShow(Draft $draft, string $id, mixed $where, mixed $value): array
    {
        [$file, $steps] = $this->find($draft, $id, $where);
        if (count($steps) !== 2 || $steps[1] !== 'visible' || ! is_bool($value)) {
            $this->no('Only a whole part can be hidden.');
        }
        $this->set($draft, $file, $steps, $value);
        $links = 0;
        $draft->links(function (string $to, array $from) use ($id, $steps, &$links): ?string {
            $links += (int) (($to === "part:$steps[0]" && $from['id'] === $id) || $to === "page:$id#$steps[0]");

            return null;
        });

        return ['links' => $links];
    }

    /** @return array<string, mixed> */
    private function doMove(Draft $draft, string $id, mixed $where, mixed $value): array
    {
        [$file, $steps] = $this->find($draft, $id, $where);
        if ($steps[0] === 'old') {
            $this->no('It can’t go there.');
        }
        [$list, $at] = $this->list($draft, $file, $steps, 'It can’t go there.');
        if (! is_int($value) || $value < 0 || $value >= count($list)) {
            $this->no('It can’t go there.');
        }
        $item = array_splice($list, $at, 1);
        array_splice($list, $value, 0, $item);
        $this->set($draft, $file, array_slice($steps, 0, -1), $list);

        return [];
    }

    /** @return array<string, mixed> */
    private function doCopy(Draft $draft, string $id, mixed $where): array
    {
        [$file, $steps, $now] = $this->find($draft, $id, $where);
        if (in_array($steps[0], ['old', 'order'], true)) {
            $this->no('That can’t be copied.');
        }
        [$list, $at] = $this->list($draft, $file, $steps, 'That block is not part of a list.');
        array_splice($list, $at + 1, 0, [$now]);
        $this->set($draft, $file, array_slice($steps, 0, -1), $list);

        return [];
    }

    /** @return array<string, mixed> */
    private function doDelete(Draft $draft, string $id, mixed $where): array
    {
        [$file, $steps] = $this->find($draft, $id, $where);
        if (in_array($steps[0], ['old', 'order'], true)) {
            $this->no('That can’t be deleted here.');
        }
        [$list, $at] = $this->list($draft, $file, $steps, 'That block is not part of a list.');
        if (count($list) === 1) {
            $this->no($steps[0] === 'nav' ? 'The menu needs at least one word.' : 'This is the last one. Hide the whole part instead.');
        }
        array_splice($list, $at, 1);
        $this->set($draft, $file, array_slice($steps, 0, -1), $list);

        return [];
    }

    /** @return array<string, mixed> */
    private function doPhoto(Draft $draft, string $id, mixed $where, mixed $value): array
    {
        [$file, $steps] = $this->find($draft, $id, $where);
        if (! preg_match('/^(photo|[a-z]\w*Photo)$/D', (string) end($steps))) {
            $this->no('A picture can’t go there.');
        }
        $bytes = is_string($value) ? (string) base64_decode($value) : '';
        // The first bytes decide, never the name that was sent.
        $kind = match (true) {
            str_starts_with($bytes, "\x89PNG") => 'png',
            str_starts_with($bytes, "\xFF\xD8\xFF") => 'jpg',
            str_starts_with($bytes, 'RIFF') && substr($bytes, 8, 4) === 'WEBP' => 'webp',
            default => $this->no('Use a JPG, PNG or WebP picture.'),
        };
        if (strlen($bytes) > 5_000_000) {
            $this->no('The picture can be at most 5 MB.');
        }
        $name = bin2hex(random_bytes(8)).".$kind";
        if (! is_dir($this->photos) && ! mkdir($this->photos, 0755, true) || file_put_contents("$this->photos/$name", $bytes) === false) {
            throw new \RuntimeException("Can't write in $this->photos.");
        }
        $this->set($draft, $file, $steps, "/photos/$name");

        return ['photo' => "/photos/$name"];
    }

    /* ---------- whole pages ---------- */

    /** @return array<string, mixed> */
    private function doAddPage(Draft $draft, string $id, mixed $where, mixed $value): array
    {
        $name = $this->clean(is_array($value) ? $value['name'] ?? '' : '');
        if ($name === '' || $this->longer($name, 60)) {
            $this->no('Give the page a short name.');
        }
        if (count($draft->ids()) >= 200) {
            $this->no('That is the most pages this site can have.');
        }
        $base = '/'.(rtrim(substr($this->slug(str_replace('/', ' ', $name)), 0, 60), '-') ?: 'page');
        // Old addresses are taken too, so a new page never breaks a forward by accident.
        $taken = array_merge(...array_map(fn ($i) => [$draft->page($i)['address'], ...($draft->page($i)['old'] ?? [])], $draft->ids()));
        $address = $base;
        for ($n = 2; in_array($address, $taken, true) || $this->reserved(substr($address, 1)); $n++) {
            $address = "$base-$n";
        }
        $copy = ! empty($value['copy']);
        $start = $copy ? $draft->page($id) : json_decode((string) @file_get_contents("$this->content/new-page.json"), true);
        if (! is_array($start)) {
            $this->no('Add content/new-page.json first. A new page starts with it.');
        }
        $brand = $draft->docs['site.json']['brand'] ?? '';
        $page = ['name' => $name, 'address' => $address, 'draft' => true, 'title' => $brand ? "$name | $brand" : $name] + $start;
        if (isset($page['hero']['title'])) {
            $page['hero']['title'] = $name;
        }
        // Without "old", nobody has seen this page yet, so changing its address needs no forward.
        unset($page['old']);
        if ($copy) {
            $page['description'] = ''; // the same description twice is bad for Google
        }
        $fresh = 'p'.bin2hex(random_bytes(5));
        $draft->docs["pages/$fresh.json"] = $page;
        $draft->touched["pages/$fresh.json"] = true;

        return ['go' => $fresh];
    }

    /** @return array<string, mixed> */
    private function doAddress(Draft $draft, string $id, mixed $where, mixed $value): array
    {
        if ($id === 'home') {
            $this->no('The first page always has the address /');
        }
        $typed = (string) preg_replace('~^https?://[^/]+~i', '', trim(is_string($value) ? $value : ''));
        $address = '/'.$this->slug($typed);
        if (! preg_match(self::ADDRESS, $address) || strlen($address) > 100) {
            $this->no('Use letters a to z, numbers and dashes, like /prices');
        }
        if ($this->reserved(explode('/', $address)[1])) {
            $this->no('That address is used by the site itself.');
        }
        $page = $draft->page($id);
        $before = $page['address'];
        if ($address === $before) {
            return [];
        }
        // An address belongs to one page. A page that uses it now wins from an old address elsewhere.
        foreach ($draft->ids() as $other) {
            if ($other !== $id && $draft->page($other)['address'] === $address) {
                $this->no("“{$draft->page($other)['name']}” already uses $address.");
            }
        }
        foreach ($draft->ids() as $other) {
            if (in_array($address, $draft->page($other)['old'] ?? [], true)) {
                $this->set($draft, "pages/$other.json", ['old'], array_values(array_diff($draft->page($other)['old'], [$address])));
            }
        }
        $this->set($draft, "pages/$id.json", ['address'], $address);
        if (isset($page['old'])) {
            $this->keepOld($draft, $id, [$before]);
        }

        return ['address' => $address] + (isset($page['old']) ? ['forward' => $before] : []);
    }

    /** @param list<string> $addresses */
    private function keepOld(Draft $draft, string $id, array $addresses): void
    {
        $page = $draft->page($id);
        $this->set($draft, "pages/$id.json", ['old'], array_values(array_diff(array_unique([...($page['old'] ?? []), ...$addresses]), [$page['address']])));
    }

    /** @return array<string, mixed> */
    private function doForget(Draft $draft, string $id, mixed $where, mixed $value): array
    {
        $old = $draft->page($id)['old'] ?? [];
        if (! is_string($value) || ! in_array($value, $old, true)) {
            $this->no('That old address is not here.');
        }
        $this->set($draft, "pages/$id.json", ['old'], array_values(array_diff($old, [$value])));

        return [];
    }

    /** @return array<string, mixed> */
    private function doPublish(Draft $draft, string $id, mixed $where, mixed $value): array
    {
        if ($id === 'home') {
            $this->no('The first page is always on the website.');
        }
        if (! is_bool($value)) {
            $this->no('That is only on or off.');
        }
        $page = $draft->page($id);
        if ($value) {
            if (empty($page['description'])) {
                $this->no('First write a description for Google.');
            }
            foreach ($draft->ids() as $other) {
                foreach (['title', 'description'] as $key) {
                    if ($other !== $id && ($draft->page($other)[$key] ?? null) === $page[$key]) {
                        $this->no("“{$draft->page($other)['name']}” has the same $key. Google needs a different one here.");
                    }
                }
            }
            if (! isset($page['old'])) {
                $this->set($draft, "pages/$id.json", ['old'], []);
            }
        }
        $this->set($draft, "pages/$id.json", ['draft'], ! $value);

        return [];
    }

    /** @return array<string, mixed> */
    private function doMenu(Draft $draft, string $id, mixed $where, mixed $value): array
    {
        $nav = $draft->docs['site.json']['nav'] ?? $this->no('This site has no menu to change.');
        $rest = array_values(array_filter($nav, fn ($n) => $n['to'] !== "page:$id"));
        if ($value === true) {
            $nav = count($rest) < count($nav) ? $nav : [...$nav, ['label' => $draft->page($id)['name'], 'to' => "page:$id"]];
        } elseif ($value === false) {
            $nav = $rest ?: $this->no('The menu needs at least one word.');
        } else {
            $this->no('That is only on or off.');
        }
        $this->set($draft, 'site.json', ['nav'], $nav);

        return [];
    }

    /** Deletes a page. Its addresses and the links to it lead to another page from now on.
     * @return array<string, mixed> */
    private function doDeletePage(Draft $draft, string $id, mixed $where, mixed $value, mixed $to): array
    {
        if ($id === 'home') {
            $this->no('The first page can’t be deleted.');
        }
        if (! is_string($to) || $to === $id || ! in_array($to, $draft->ids(), true)) {
            $this->no('Choose where visitors should go instead.');
        }
        if (! empty($draft->page($to)['draft'])) {
            $this->no('Choose a page that is on the website.');
        }
        $gone = $draft->page($id);
        $nav = $draft->docs['site.json']['nav'] ?? [];
        $keep = array_values(array_filter($nav, fn ($n) => (Links::split((string) $n['to'])['page'] ?? null) !== $id));
        if ($keep && count($keep) < count($nav)) {
            $this->set($draft, 'site.json', ['nav'], $keep);
        }
        $draft->docs["pages/$id.json"] = null;
        $draft->touched["pages/$id.json"] = true;
        $links = 0;
        $draft->links(function (string $t) use ($id, $to, &$links): ?string {
            if ((Links::split($t)['page'] ?? null) !== $id) {
                return null;
            }
            $links++;

            return "page:$to";
        });
        if (isset($gone['old'])) {
            $this->keepOld($draft, $to, [$gone['address'], ...$gone['old']]);
        }

        return ['go' => $to, 'links' => $links];
    }
}
