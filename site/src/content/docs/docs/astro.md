---
title: "Your first Astro site"
description: "Build a one-page Astro site that you can click and change. It takes about ten minutes."
---

You make a small bakery page, then change it by clicking. You need Node 22 or newer.

## 1. Install

```sh
mkdir bakery && cd bakery
npm init -y && npm pkg set type=module
npm install astro
npm install https://github.com/krag-tech/pagepoke/releases/download/v0.1.0/pagepoke-0.1.0.tgz
```

## 2. Write the content

`content/site.yaml` has what every page shares.

```yaml
brand: Hill Bakery
email: hello@example.com
look:
  accent: '#ffc53d'
nav:
  - { label: Bread, to: 'page:home#breads' }
```

`content/pages/home.yaml` is the first page. Its file name is always `home`.

```yaml
name: Home
address: /
old: []
title: Hill Bakery
description: Bread baked every morning.
order: [breads]
hero:
  title: Bread at six
  text: We bake **every morning**. Come early.
  button: See the bread
  buttonTo: part:breads
breads:
  visible: true
  title: Today
  items:
    - {title: Kurakkan loaf, text: Dark and soft.}
    - {title: Tea buns, text: Six in a bag.}
```

`content/new-page.yaml` is what a new page starts with. Copy the home page, remove `address` and `old`, and empty the description:

```yaml
name: New page
title: New page
description: ''
order: [breads]
# ...and the same parts as in home.yaml
```

## 3. Say what the panels show

Save this as `pagepoke.json`. The [settings page](/docs/settings/) explains each line.

```json
{
  "parts": { "breads": "breads" },
  "look": { "accent": { "label": "Main colour", "css": "--accent", "text": "#1c1a17" } },
  "fields": { "brand": { "label": "Name of the site" }, "email": { "label": "Email", "kind": "email" } }
}
```

## 4. Connect it

`astro.config.mjs`:

```js
import { defineConfig } from 'astro/config';
import pagepoke from 'pagepoke/astro';

export default defineConfig({
  devToolbar: { enabled: false }, // it would cover the Edit button
  integrations: [pagepoke()],
});
```

## 5. Make the page

One file shows every page. Save it as `src/pages/[...path].astro`.

```astro
---
import { allPages, openPage, Site } from 'pagepoke';

const editing = import.meta.env.DEV;
const site = new Site(process.cwd(), 'pagepoke.json');

export const getStaticPaths = () =>
  allPages(new Site(process.cwd(), 'pagepoke.json')).map((p) => ({ params: { path: p.address.slice(1) || undefined } }));

const page = openPage(site, Astro.params.path, { editing });
if (!page) return new Response(null, { status: 404 });
---
<!doctype html>
<html lang="en" {...page.html()}>
  <head>
    <meta charset="utf-8" />
    <title>{page.get('title')}</title>
    <meta name="description" content={page.get('description')} />
  </head>
  <body>
    <header>
      <b {...page.edit('brand')}>{page.get('brand')}</b>
      <nav>{page.menu().map((m) => <a {...page.item(m.at)} {...page.edit(`${m.at}.label`)} {...page.link(`${m.at}.to`)}>{m.label}</a>)}</nav>
    </header>
    <main>
      <h1 {...page.edit('hero.title')}>{page.get('hero.title')}</h1>
      <p {...page.editRich('hero.text')} set:html={page.rich('hero.text')} />
      <a {...page.edit('hero.button')} {...page.link('hero.buttonTo')}>{page.get('hero.button')}</a>

      {page.parts().includes('breads') && (
        <section {...page.part('breads')}>
          <h2 {...page.edit('breads.title')}>{page.get('breads.title')}</h2>
          <ul>
            {page.each('breads.items').map((at) => (
              <li {...page.item(at)}>
                <h3 {...page.edit(`${at}.title`)}>{page.get(`${at}.title`)}</h3>
                <p {...page.editRich(`${at}.text`)} set:html={page.rich(`${at}.text`)} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  </body>
</html>
```

## 6. Poke it

```sh
npx astro dev
```

Open the address it shows and press **Edit this page**. Click the headline, type, and press Enter. Then look at `content/pages/home.yaml`: your words are in it.

## 7. Publish

```sh
npx astro build
```

The `dist` folder has plain files, without the editor and without the marks. Next: [going live](/docs/going-live/).
