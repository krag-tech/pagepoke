---
title: "Sroute and Karch"
description: "Add Pagepoke to a Sroute site or a Karch app with one call."
---

One call adds your pages, their old addresses and the editor. With Karch, its login decides who may edit.

## Install

```sh
composer config repositories.pagepoke vcs https://github.com/krag-tech/pagepoke
composer require krag/pagepoke
```

Add `content`, `content/new-page.json` and `pagepoke.json` as in [your first PHP site](/docs/php/#2-write-the-content).

## Connect it

In Karch, `site/routes.php`:

```php
use Krag\Pagepoke\{Editor, Site, Sroute};

$content = new Site("$app->folder/content", "$app->folder/public", "$app->folder/pagepoke.json");
Sroute::add($app, new Editor($content, fn () => $app->auth()->user()?->role === 'admin'));
```

Remove the old route for `/`, because Pagepoke answers it now. The login comes from `./karch add login`.

In Sroute, add this to `sroute.php` before `return $site->run();`. The folder of an old site is open to visitors, so keep `content` and `pagepoke.json` one folder up, next to it:

```php
use Krag\Pagepoke\{Editor, Site as Content, Sroute};

$private = dirname($site->folder);
$content = new Content("$private/content", $site->folder, "$private/pagepoke.json");
Sroute::add($site, new Editor($content, function () {
    Krag\Sroute\Session::start();

    return ($_SESSION['role'] ?? '') === 'admin'; // what your own login sets
}));
```

## Make the view

Pages use the view `site/views/page.html`. For another one, add its name: `Sroute::add($app, $editor, 'my-view')`.

```html
<!doctype html>
<html lang="en"{{ html }}>
<head><meta charset="utf-8"><title>{{ title }}</title><meta name="description" content="{{ description }}"></head>
<body>
<header>
  <b{{ 'brand' | edit }}>{{ site.brand }}</b>
  <nav>{% for m in menu %}<a{{ m.at | item }}{{ m.at | edit('label') }}{{ m.at | link('to') }}>{{ m.label }}</a> {% endfor %}</nav>
</header>
<main>
  <h1{{ 'hero.title' | edit }}>{{ hero.title }}</h1>
  <p{{ 'hero.text' | editRich }}>{{ 'hero.text' | rich }}</p>
  <a{{ 'hero.button' | edit }}{{ 'hero.buttonTo' | link }}>{{ hero.button }}</a>

  {% for p in parts %}{% if p == 'breads' %}
  <section{{ 'breads' | part }}>
    <h2{{ 'breads.title' | edit }}>{{ breads.title }}</h2>
    {% for b in breads.items %}
    <div{{ b.at | item }}><h3{{ b.at | edit('title') }}>{{ b.title }}</h3><p{{ b.at | editRich('text') }}>{{ b.at | rich('text') }}</p></div>
    {% endfor %}
  </section>
  {% endif %}{% endfor %}
</main>
{{ editor }}
</body>
</html>
```

Each block in a list has `at`, its place in the content. That is what `b.at | edit('title')` uses. A plain list of lines gives `text` and `at` for each line.
