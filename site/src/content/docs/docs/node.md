---
title: "Node servers"
description: "Use Pagepoke with Express, Connect or any Node server that takes req, res and next."
---

## Install

```sh
npm install express
npm install https://github.com/krag-tech/pagepoke/releases/download/v0.1.0/pagepoke-0.1.0.tgz
```

Add `content`, `content/new-page.yaml` and `pagepoke.json` as in [your first Astro site](/docs/astro/#2-write-the-content).

## Connect it

```js
import express from 'express';
import { attributes as a, forward, openPage, serve, Site } from 'pagepoke';

const site = new Site(process.cwd(), 'pagepoke.json');
const safe = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const mayEdit = () => process.env.EDIT === 'yes'; // on a real site, ask your own login

const app = express();
app.use(express.static('public')); // photos
app.use(forward(site));
app.use(serve(site, { allow: mayEdit }));
app.use((req, res) => {
  const page = openPage(site, req.path, { editing: mayEdit(req) });
  if (!page) return res.status(404).send('There is no page here.');
  res.send(`<!doctype html>
<html lang="en"${a(page.html())}>
<head><meta charset="utf-8"><title>${safe(page.get('title'))}</title></head>
<body>
<main>
  <h1${a(page.edit('hero.title'))}>${safe(page.get('hero.title'))}</h1>
  <p${a(page.editRich('hero.text'))}>${page.rich('hero.text')}</p>
</main>
${page.editing ? '<script type="module" src="/__edit/pagepoke.js"></script>' : ''}
</body>
</html>`);
});
app.listen(3000, '127.0.0.1');
```

```sh
EDIT=yes node server.mjs
```

Open `http://localhost:3000` and press **Edit this page**.

On a real site, replace `mayEdit` with your login, such as `(req) => req.session?.role === 'admin'`. Put `serve` after the code that reads the session.

## The three pieces

| Function | What it does |
|---|---|
| `forward(site)` | Sends visitors of an old address to the new one |
| `serve(site, { allow })` | Answers the editor at `/__edit`. Use `path` for another address |
| `openPage(site, address, { editing })` | Gives the page to show, or `null` |

Without `allow`, only you can edit, from your own computer, and never when `NODE_ENV` is `production`.

If something in front of your server reads JSON bodies, such as `express.json()`, raise its limit to `8mb`, or photos won't fit.
