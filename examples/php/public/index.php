<?php

use Krag\Pagepoke\{Editor, Site};

// PHP's own test server asks us first. Let it send photos and other files itself.
if (PHP_SAPI === 'cli-server' && is_file(__DIR__.parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH)) && $_SERVER['REQUEST_URI'] !== '/') {
    return false;
}
spl_autoload_register(fn ($c) => require dirname(__DIR__, 3).'/php/src/'.basename(str_replace('\\', '/', $c)).'.php'); // yours: require 'vendor/autoload.php'

$folder = dirname(__DIR__);
$editor = new Editor(
    new Site("$folder/content", __DIR__, "$folder/pagepoke.json"),
    // Who may edit? This sample lets in anyone on this computer. On a real site, ask your own login:
    // fn () => ($_SESSION['role'] ?? '') === 'admin'
    fn () => PHP_SAPI === 'cli-server' && in_array($_SERVER['REMOTE_ADDR'], ['127.0.0.1', '::1'], true),
);
$editor->run();

$page = $editor->page(explode('?', $_SERVER['REQUEST_URI'])[0]);
if (! $page) {
    http_response_code(404);
    exit('There is no page here.');
}
require "$folder/view.php";
