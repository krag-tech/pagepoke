---
title: "Going live"
description: "Put a Pagepoke site online with Astro, PHP or Node."
---

## Astro

```sh
npx astro build
```

Set `site` in `astro.config.mjs` to your real address first. Then put the `dist` folder on any host.

Old addresses are real 301s on Cloudflare and Netlify, which read `dist/_redirects`. On other hosts a small page at the old address does the same.

To change the site later, edit on your computer, build and publish again.

## PHP

1. Point the domain at the `public` folder, so `content` can't be opened from outside.
2. Send every address without a file to `public/index.php`. For Apache, in `public/.htaccess`:

   ```apache
   RewriteEngine On
   RewriteCond %{REQUEST_FILENAME} !-f
   RewriteRule ^ index.php [L]
   ```
3. Let PHP write in `content`, `content/pages` and `public/photos`.
4. Change who may edit from "my computer" to your login.

## Node

Set `NODE_ENV=production` and `allow`. The server needs to write in `content` and `public/photos`. Run one copy of it, because undo is kept in memory.

## Keep a copy of the content

People now change files on the server. Before you publish new code, bring the content home, or you write over their work:

```sh
rsync -av server:/var/www/site/content/ ./content/
rsync -av server:/var/www/site/public/photos/ ./public/photos/
```

Leave `.history.json` and `.lock` out of Git. PHP keeps its undo steps in them.
