---
title: "Your first PHP site"
description: "Build a one-page PHP site that people can edit online. It takes about ten minutes."
---

You make a small bakery page, then change it by clicking. You need PHP 8.1 or newer and [Composer](https://getcomposer.org).

## 1. Install

```sh
mkdir bakery && cd bakery
composer config repositories.pagepoke vcs https://github.com/krag-tech/pagepoke
composer require krag/pagepoke
```

If Composer asks to make a `composer.json`, say yes.

## 2. Write the content

`content/site.json` has what every page shares.

```json
{
    "brand": "Hill Bakery",
    "email": "hello@example.com",
    "look": {
        "accent": "#ffc53d"
    },
    "nav": [
        {
            "label": "Bread",
            "to": "page:home#breads"
        }
    ]
}
```

`content/pages/home.json` is the first page. Its file name is always `home`.

```json
{
    "name": "Home",
    "address": "/",
    "old": [],
    "title": "Hill Bakery",
    "description": "Bread baked every morning.",
    "order": [
        "breads"
    ],
    "hero": {
        "title": "Bread at six",
        "text": "We bake **every morning**. Come early.",
        "button": "See the bread",
        "buttonTo": "part:breads"
    },
    "breads": {
        "visible": true,
        "title": "Today",
        "items": [
            {
                "title": "Kurakkan loaf",
                "text": "Dark and soft."
            },
            {
                "title": "Tea buns",
                "text": "Six in a bag."
            }
        ]
    }
}
```

`content/new-page.json` is what a new page starts with. Copy the home page, remove `address` and `old`, and empty the description.

## 3. Say what the panels show

Save this as `pagepoke.json`. The [settings page](/docs/settings/) explains each line.

```json
{
  "parts": { "breads": "breads" },
  "look": { "accent": { "label": "Main colour", "css": "--accent", "text": "#1c1a17" } },
  "fields": { "brand": { "label": "Name of the site" }, "email": { "label": "Email", "kind": "email" } }
}
```

## 4. Make the page

One file shows every page. Save it as `public/index.php`.

```php
<?php

use Krag\Pagepoke\{Editor, Site};

$folder = dirname(__DIR__);
require "$folder/vendor/autoload.php";

$editor = new Editor(
    new Site("$folder/content", __DIR__, "$folder/pagepoke.json"),
    // Who may edit? For now, you on your own computer.
    fn () => PHP_SAPI === 'cli-server' && in_array($_SERVER['REMOTE_ADDR'], ['127.0.0.1', '::1'], true),
);
$editor->run(); // answers the editor, and forwards old addresses

$page = $editor->page(explode('?', $_SERVER['REQUEST_URI'])[0]);
if (! $page) {
    http_response_code(404);
    exit('There is no page here.');
}
?>
<!doctype html>
<html lang="en"<?= $page->html() ?>>
<head>
  <meta charset="utf-8">
  <title><?= $page->text('title') ?></title>
  <meta name="description" content="<?= $page->text('description') ?>">
</head>
<body>
<header>
  <b<?= $page->edit('brand') ?>><?= $page->text('brand') ?></b>
  <nav>
<?php foreach ($page->menu() as $m) { ?>
    <a<?= $page->item($m['at']).$page->edit("$m[at].label").$page->link("$m[at].to") ?>><?= $m['label'] ?></a>
<?php } ?>
  </nav>
</header>
<main>
  <h1<?= $page->edit('hero.title') ?>><?= $page->text('hero.title') ?></h1>
  <p<?= $page->editRich('hero.text') ?>><?= $page->rich('hero.text') ?></p>
  <a<?= $page->edit('hero.button').$page->link('hero.buttonTo') ?>><?= $page->text('hero.button') ?></a>

<?php if (in_array('breads', $page->parts(), true)) { ?>
  <section<?= $page->part('breads') ?>>
    <h2<?= $page->edit('breads.title') ?>><?= $page->text('breads.title') ?></h2>
    <ul>
<?php foreach ($page->each('breads.items') as $at) { ?>
      <li<?= $page->item($at) ?>>
        <h3<?= $page->edit("$at.title") ?>><?= $page->text("$at.title") ?></h3>
        <p<?= $page->editRich("$at.text") ?>><?= $page->rich("$at.text") ?></p>
      </li>
<?php } ?>
    </ul>
  </section>
<?php } ?>
</main>
<?= $page->script() ?>
</body>
</html>
```

## 5. Poke it

```sh
php -S localhost:8000 -t public public/index.php
```

Open `http://localhost:8000` and press **Edit this page**. Click the headline, type, and press Enter. Then look at `content/pages/home.json`: your words are in it.

## 6. Let the right people in

The sample lets in only you, on your own computer. On a real site, ask your own login:

```php
session_start();
// ...
fn () => ($_SESSION['role'] ?? '') === 'admin',
```

Visitors get a page without marks and without the editor. Next: [who can edit](/docs/safety/) and [going live](/docs/going-live/).
