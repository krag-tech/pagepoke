<?php

declare(strict_types=1);

namespace Krag\Pagepoke;

use Krag\Sroute\HttpException;
use Krag\Sroute\Page as View;
use Krag\Sroute\Response;
use Krag\Sroute\SafeHtml;
use Krag\Sroute\Site as App;

/** Puts Pagepoke in a Sroute site or a Karch app, with one line: Sroute::add($app, $editor); */
final class Sroute
{
    private ?Page $page = null;

    private function __construct(private readonly Editor $editor) {}

    /** Adds the pages, their old addresses, the editor, and the words your views use. $view is the view that shows a page. */
    public static function add(App $app, Editor $editor, string $view = 'page'): void
    {
        $kit = new self($editor);
        $answer = fn (string $path) => function () use ($app, $editor, $path): Response {
            $r = $app->request;
            $body = $r->method === 'POST' ? (string) json_encode($r->body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) : '';
            [$status, $type, $text] = $editor->answer($r->method, $path, $r->query, $r->headers, $body);

            return new Response($text, $status, ['Content-Type' => $type, 'Cache-Control' => $type === 'application/json' ? 'no-store' : 'no-cache']);
        };
        $app->get($editor->path, $answer($editor->path));
        $app->post($editor->path, $answer($editor->path));
        $app->get("$editor->path/pagepoke.js", $answer("$editor->path/pagepoke.js"));

        foreach ($editor->site->all() as $id => $page) {
            if ($id !== 'site') {
                $app->get($page['address'], fn () => $kit->show($page['address'], $view));
            }
        }
        foreach ($editor->site->forwards() as $old => $to) {
            $app->get($old, fn () => Response::redirect($to, 301)->header('Cache-Control', 'no-cache'));
        }

        // In a view: {{ 'hero.title' | edit }}, and in a list: {{ item.at | edit('title') }}
        foreach (['edit', 'editRich', 'item', 'photo', 'part', 'link', 'rich'] as $name) {
            $app->views->filter($name, fn (mixed $at, string $in = '') => new SafeHtml($kit->page ? $kit->page->$name($at.($in !== '' ? ".$in" : '')) : ''));
        }
    }

    private function show(string $address, string $view): View
    {
        $page = $this->page = $this->editor->page($address) ?? throw new HttpException(404, 'Page not found.');
        $menu = array_map(fn ($m) => ['label' => new SafeHtml($m['label']), 'href' => new SafeHtml($m['href'])] + $m, $page->menu());

        return new View($view, self::places($page->data, '') + [
            'site' => self::places($page->site, ''),
            'menu' => $menu,
            'parts' => $page->parts(),
            'html' => new SafeHtml($page->html()),
            'editor' => new SafeHtml($page->script()),
        ]);
    }

    /** Gives every block in a list its place, as "at". A line of text in a list becomes "text" and "at".
     * @param array<array-key, mixed> $node
     * @return array<array-key, mixed> */
    private static function places(array $node, string $at): array
    {
        $list = $node !== [] && array_is_list($node);
        foreach ($node as $key => $value) {
            $here = $at === '' ? (string) $key : "$at.$key";
            if (is_array($value)) {
                $value = self::places($value, $here);
            } elseif ($list) {
                $value = ['text' => $value];
            }
            $node[$key] = $list && is_array($value) ? ['at' => $here] + $value : $value;
        }

        return $node;
    }
}
