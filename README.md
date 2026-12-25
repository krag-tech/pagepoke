# Pagepoke

**Click something on your website and change it.** A small editor that works on the page itself, for sites whose content is in files.

| Works with | How |
|---|---|
| Astro | `pagepoke/astro` |
| Vite, Express, any Node server | `serve()` and `forward()` |
| Sroute and Karch | `Sroute::add($app, $editor)` |
| Any PHP 8.1 site | `$editor->run()` |

**[Try it on its own page](https://pagepoke.krag.lk)**

It is not on npm or Packagist yet. Try the examples:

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

## 1. Mark what can change

Pagepoke doesn't care how your page is made. It reads these marks:

| Mark | Meaning |
|---|---|
| `<html data-page="home">` | The hidden name of this page |
| `data-edit="hero.title"` | Text you can type over |
| `data-rich` | That text may have bold, italic and links |
| `data-item="team.people.0"` | A block you can move, copy or delete |
| `data-photo="team.people.0.photo"` | A picture you can replace |
| `data-part="team"` | A section you can move or hide |
| `data-goes="hero.buttonTo" data-to="part:contact"` | A link whose target you choose |

Write them only while editing, so visitors never get them. After a change Pagepoke loads the page again and swaps the `header`, `main` and `footer` that are directly in `body`.

## 2. Keep the content in files

`content/site.yaml` has what every page shares, and `content/pages/home.yaml` is a page. PHP uses the same files as `.json`.

```yaml
name: Prices
address: /prices
title: Prices | My site
description: What everything costs.
order: [plans, team]          # the parts that can be moved
hero: { title: Fair prices, text: "See [our work](page:home#team).", button: Write to us, buttonTo: email }
plans: { visible: true, title: Plans, items: [] }
```

A link says **what** it leads to: `page:home`, `page:home#plans`, `part:plans` (on this page), `email` or `url:https://...`. Its key is `to`, or ends with `To`. Longer texts are in `text`, and pictures in `photo`.

## 3. Say what the panels show

`pagepoke.json`. Leave out what you don't need, and its panel disappears.

```json
{
  "parts": { "plans": "prices", "team": "team" },
  "look": { "accent": { "label": "Main colour", "css": "--accent", "text": "#14201a" } },
  "fields": { "brand": { "label": "Name of the site" }, "email": { "label": "Email", "kind": "email" } },
  "switches": { "sample": "Hide this site from Google" },
  "reserved": ["api"]
}
```

`parts` gives each section its anchor. `text` is the colour of the words on top, so nobody picks a colour they can't be read on. A new page starts as a copy of `content/new-page`.

## 4. Connect it

**Astro.** Editing works in `astro dev`. The published site is plain files, without the editor.

```js
import pagepoke from 'pagepoke/astro';
export default defineConfig({ integrations: [pagepoke()] });
```

**Express.** Add `<script type="module" src="/__edit/pagepoke.js"></script>` for people who may edit.

```js
import { forward, serve, Site } from 'pagepoke';
const site = new Site(process.cwd(), config);
app.use(forward(site), serve(site, { allow: (req) => req.session?.role === 'admin' }));
```

**PHP.** See [`examples/php`](examples/php).

```php
$editor = new Editor(new Site("$folder/content", "$folder/public", "$folder/pagepoke.json"), fn () => ($_SESSION['role'] ?? '') === 'admin');
$editor->run();
$page = $editor->page($path);
```
```php
<h1<?= $page->edit('hero.title') ?>><?= $page->text('hero.title') ?></h1>
```

**Karch or Sroute**, in `site/routes.php`:

```php
Sroute::add($app, new Editor($content, fn () => $app->auth()->user()?->role === 'admin'));
```
```html
<h1{{ 'hero.title' | edit }}>{{ hero.title }}</h1>
{% for s in services.items %}<li{{ s.at | item }}{{ s.at | edit('title') }}>{{ s.title }}</li>{% endfor %}
```

**Another PHP framework**: `$editor->answer()` takes the request and gives a status, a type and a body.

**No server at all**, for a demo. Changes stay in the visitor's browser. [`site`](site) is made this way.

```js
import { local } from 'pagepoke/local';
window.pagepoke = local({ key: 'my-demo', content, config, draw: (content) => { /* put it on the page */ } });
```

## Addresses

- **Links keep the page's hidden name**, so a new address never breaks one.
- **A changed address forwards by itself**, straight to the page and never in a circle.
- **Deleting a page** first shows the links to it, and asks where its visitors should go.
- **A new page stays hidden** until it has its own title and description.

## Safety

- `allow` decides who may edit. Without it, the Node server answers only on your own computer.
- Another website can't use your login, because the request must come from your own address.
- When two people edit, the second is told to reload instead of writing over the first.
- Keep `content` outside the public folder. Photos are checked by their first bytes and get a new name.
- PHP remembers the last 40 changes. Node forgets them when it stops.

The site must be at the root of its domain, not in a folder.

## Work on Pagepoke

`js/client` is the part in the browser. Run `npm run build -w js` after changing it. `js/node/site.mjs` and `php/src/Site.php` do the same job, and `tests/cases.json` runs on both.

```sh
npm test
npm run test:php
```

MIT. Made by [KRAG](https://krag.lk).
