<?php

// Runs tests/cases.json on PHP: php tests/cases.php. Needs nothing installed.

declare(strict_types=1);

use Krag\Pagepoke\{Behind, Editor, EditError, Links, Site};

error_reporting(E_ALL);
set_error_handler(fn ($n, $m, $f, $l) => (error_reporting() & $n) ? throw new ErrorException($m, 0, $n, $f, $l) : false);
spl_autoload_register(fn ($c) => require dirname(__DIR__).'/php/src/'.basename(str_replace('\\', '/', $c)).'.php');
$failed = $ran = 0;
function same(mixed $a, mixed $b, string $what): void
{
    if ($a !== $b) {
        throw new Exception("$what\n  got      ".json_encode($a, 320)."\n  expected ".json_encode($b, 320));
    }
}
function test(string $name, callable $do): void
{
    global $failed, $ran;
    $ran++;
    try {
        $do();
        echo "ok   $name\n";
    } catch (Throwable $e) {
        $failed++;
        echo "FAIL $name: ".$e->getMessage().' ('.basename($e->getFile()).':'.$e->getLine().")\n";
    }
}
function site(): Site
{
    $to = sys_get_temp_dir().'/pp-'.bin2hex(random_bytes(6));
    mkdir("$to/content/pages", 0700, true);
    foreach (['site.json', 'new-page.json', 'pages/home.json', 'pages/shops.json'] as $f) {
        copy(__DIR__."/sample-json/$f", "$to/content/$f");
    }

    return new Site("$to/content", "$to/public", __DIR__.'/sample/pagepoke.json');
}
$sorted = function (array $a): array {
    ksort($a);

    return $a;
};
foreach (json_decode(file_get_contents(__DIR__.'/cases.json'), true) as ['name' => $name, 'steps' => $steps]) {
    test($name, function () use ($steps, $sorted) {
        $site = site();
        $start = $site->read();
        $fresh = '';
        $real = function (mixed $v) use (&$fresh) { return json_decode(str_replace('page:new', "page:$fresh", json_encode($v)), true); };
        foreach ($steps as $i => $s) {
            $send = $real($s['send']);
            foreach (['page', 'to'] as $k) {
                $send[$k] = ($send[$k] ?? null) === 'new' ? $fresh : $send[$k] ?? null;
            }
            $at = 'step '.($i + 1).': '.substr(json_encode($s['send'], 320), 0, 90);
            $before = $site->read();
            if (isset($s['error'])) {
                try {
                    $site->change($send);
                } catch (EditError $e) {
                    same(str_contains($e->getMessage(), $s['error']) ? $s['error'] : $e->getMessage(), $s['error'], $at);
                    same($site->read(), $before, $at);
                    continue;
                }
                throw new Exception("$at was not refused");
            }
            $result = $site->change($send);
            $fresh = $send['op'] === 'addPage' ? $result['go'] : $fresh;
            foreach ($real($s['get'] ?? []) as $where => $value) {
                [$f, $p] = explode(' ', $where);
                same(array_reduce(explode('.', $p), fn ($v, $k) => $v[$k] ?? null, $site->all()[$f === 'new' ? $fresh : $f]), $value, "$at $where");
            }
            foreach ($s['is'] ?? [] as $k => $v) {
                same($result[$k], $v, "$at $k");
            }
            if (isset($s['forwards'])) {
                same($sorted($site->forwards()), $sorted($s['forwards']), $at);
            }
        }
        while ($site->state()['undo']) {
            $site->change(['op' => 'undo']);
        }
        same($site->read(), $start, 'undo everything');
    });
}
test('the panels get the same as in Node', function () {
    $state = json_decode(json_encode(site()->state('shops')), true);
    unset($state['version']);
    $order = function (array $a) use (&$order): array {
        $a = array_map(fn ($v) => is_array($v) ? $order($v) : $v, $a);
        array_is_list($a) || ksort($a);

        return $a;
    };
    same($order($state), $order(json_decode(file_get_contents(__DIR__.'/state.json'), true)), 'state');
});
test('a photo', function () {
    $site = site();
    $photo = $site->change(['op' => 'photo', 'where' => 'team.people.0.photo', 'value' => base64_encode("\x89PNGxx")])['photo'];
    same(preg_match('~^/photos/[a-f0-9]{16}\.png$~', $photo), 1, $photo);
    same(is_file(dirname($site->content)."/public$photo"), true, 'file');
});
test('two people at once', function () {
    $site = site();
    $v = $site->state()['version'];
    $site->change(['op' => 'text', 'where' => 'hero.title', 'value' => 'A', 'version' => $v]);
    try {
        $site->change(['op' => 'text', 'where' => 'hero.title', 'value' => 'B', 'version' => $v]);
    } catch (Behind) {
        file_put_contents($site->content.'/pages/home.json', "\n", FILE_APPEND);
        try {
            (new Site($site->content, 'x', $site->config))->change(['op' => 'undo']);
        } catch (EditError $e) {
            same(str_contains($e->getMessage(), 'Something else'), true, $e->getMessage());

            return;
        }
    }
    throw new Exception('was not refused');
});
test('texts never let code through', function () {
    $f = fn ($t) => $t === 'page:p1' ? '/prices' : null;
    same(Links::rich('a **b** *c* [d e](https://x.example/?a=1&b=2)'), 'a <strong>b</strong> <em>c</em> <a href="https://x.example/?a=1&amp;b=2">d e</a>', 'rich');
    same(Links::rich('[a](page:p1) [b](page:gone) 2 \\* 3 \\[x\\]', $f), '<a href="/prices">a</a> b 2 * 3 [x]', 'own');
    foreach (['<img src=x onerror=alert(1)>', '[x](javascript:alert(1))', '[x](//evil.example)', '[x](data:text/html,x)', '[x](https://a"onclick=x)', '**<script>**', "\0000\0", '[<b>](https://a.example)', '[x](&#106;avascript:x)', '[x](https://a&quot;onclick=x)'] as $t) {
        same(preg_match('~<(img|script|b)\b|javascript:[^)]*">|href="(//|data)|" ?onclick~i', Links::rich($t)), 0, Links::rich($t));
    }
});
test('who may do what', function () {
    $site = site();
    $h = ['host' => 'a.lk', 'origin' => 'https://a.lk', 'content-type' => 'application/json'];
    $body = '{"op":"text","where":"hero.title","value":"Hi"}';
    $no = new Editor($site, fn () => false);
    $yes = new Editor($site, fn () => true);
    foreach ([[$no, 'GET', $h, 403], [$no, 'POST', $h, 403], [$yes, 'POST', ['origin' => 'https://evil.lk'] + $h, 403], [$yes, 'POST', ['origin' => ''] + $h, 403], [$yes, 'POST', ['origin' => 'https://a.lk:8443'] + $h, 403], [$yes, 'POST', ['content-type' => 'text/plain'] + $h, 403], [$yes, 'DELETE', $h, 403], [$yes, 'GET', $h, 200], [$yes, 'POST', $h, 200]] as $i => [$e, $method, $headers, $status]) {
        same($e->answer($method, '/__edit', [], $headers, $body)[0], $status, "try $i");
    }
    same($yes->answer('POST', '/__edit', [], $h, '{')[0], 400, 'bad JSON');
    same(strlen($no->answer('GET', '/__edit/pagepoke.js', [], $h, '')[2]) > 9000, true, 'script');
    $site->change(['op' => 'addPage', 'value' => ['name' => 'Secret']]);
    same($no->page('/secret'), null, 'a page that is not shown');
    same($yes->page('/secret')?->text('name'), 'Secret', 'for the editor');
    $site->change(['op' => 'show', 'where' => 'plans.visible', 'value' => false]);
    $page = $no->page('/online-shops/');
    same([$page->edit('hero.title'), $page->script(), $page->part('steps')], ['', '', ' id="plan"'], 'no marks for visitors');
    same(array_column($page->menu(), 'label'), ['Plan', 'Crew', 'Contact'], 'the menu word for a hidden part');
    same(str_contains($page->rich('plans.text'), '<a'), false, 'a link to a hidden part');
    same(str_contains($yes->page('/')->link('hero.buttonTo'), ' data-goes="hero.buttonTo" data-to="part:contact"'), true, 'marks for the editor');
});
echo "\n$ran tests, $failed failed\n";
exit($failed ? 1 : 0);
