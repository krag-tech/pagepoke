# Pagepoke

[![Pagepoke. Poke the page. It changes.](.github/cover.webp)](https://pagepoke.krag.lk)

**Click something on your website and change it.** A small editor that works on the page itself, for sites whose content is in files.

| Works with | How |
|---|---|
| Astro | `pagepoke/astro` |
| Vite, Express, any Node server | `serve()` and `forward()` |
| Sroute and Karch | `Sroute::add($app, $editor)` |
| Any PHP 8.1 site | `$editor->run()` |

**[Try it on its own page](https://pagepoke.krag.lk)**

[Documentation](https://pagepoke.krag.lk/docs/) · [First Astro site](https://pagepoke.krag.lk/docs/astro/) · [First PHP site](https://pagepoke.krag.lk/docs/php/)

```sh
npm install https://github.com/krag-tech/pagepoke/releases/download/v0.1.0/pagepoke-0.1.0.tgz
```
```sh
composer config repositories.pagepoke vcs https://github.com/krag-tech/pagepoke
composer require krag/pagepoke
```

Or try the examples in this repo:

```sh
npm install && npm run dev                                  # Astro, http://localhost:4321
php -S localhost:8000 -t examples/php/public examples/php/public/index.php   # PHP
```

Then press **Edit this page**.

- **Click any text** and type. Enter saves, Escape goes back.
- **Select words** in a longer text for bold, italic or a link.
- **Click a button or menu word** to change it, and choose where it goes.
- **Click a photo** to replace it.
- **Drag the handle** beside a block to move it. Press the handle to copy or delete the block.
- **Pages** and **This page** add, hide, move and delete pages.
- Cmd+Z undoes everything, also a deleted page.

## How it works

1. Your texts live in files: `content/site.yaml` and `content/pages`. PHP uses `.json`.
2. Your page marks what may change, only while someone may edit:

   ```html
   <h1 data-edit="hero.title">Fair prices</h1>
   ```
3. One script runs in the browser, and a small server part saves to the files. `allow` asks your own login who may edit.

Links keep a page's hidden name, so a new address never breaks one, and the old address forwards by itself.

It is young. The site must be at the root of its domain. It doesn't suit WordPress and other systems that keep their content in a database.

## Work on Pagepoke

`js/client` is the part in the browser. Run `npm run build -w js` after changing it. `js/node/site.mjs` and `php/src/Site.php` do the same job, and `tests/cases.json` runs on both.

```sh
npm test
npm run test:php
```

MIT. Made by [KRAG](https://krag.lk).
