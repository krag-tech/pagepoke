// For astro.config.mjs. Editing works in "astro dev" only, and the published site has nothing of it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Site } from './site.mjs';
import { forward, serve } from './serve.mjs';

/** @param {object | string} config the settings, or the file they are in
 * @param {{ route?: string }} options the page that shows every address */
export default function pagepoke(config = 'pagepoke.json', { route: file = '[...path].astro' } = {}) {
  let dev = false;
  let root = process.cwd();
  let web;
  const open = () => new Site(root, typeof config === 'string' ? JSON.parse(fs.readFileSync(path.join(root, config), 'utf8')) : config);
  return {
    name: 'pagepoke',
    hooks: {
      'astro:config:setup': ({ command, config: astro, injectScript }) => {
        dev = command === 'dev';
        root = fileURLToPath(astro.root);
        if (dev) injectScript('page', `{ const s = document.createElement('script'); s.type = 'module'; s.src = '/__edit/pagepoke.js'; document.head.append(s); }`);
      },
      'astro:config:done': ({ config: astro }) => { web = astro.site; },
      // While editing, pages come and go. Looking them up on every visit means a new page opens at once.
      'astro:route:setup': ({ route }) => { if (dev && route.component.endsWith(file)) route.prerender = false; },
      'astro:server:setup': ({ server }) => {
        const site = open();
        server.middlewares.use(forward(site, { lasting: false }));
        server.middlewares.use(serve(site));
      },
      // Old addresses: a real 301 where the host reads _redirects (Cloudflare, Netlify), and a page that forwards everywhere else.
      'astro:build:done': ({ dir, logger }) => {
        const out = fileURLToPath(dir);
        const forwards = Object.entries(open().forwards());
        if (!forwards.length) return;
        fs.appendFileSync(path.join(out, '_redirects'), forwards.map(([from, to]) => `${from} ${to} 301\n${from}/ ${to} 301\n`).join(''));
        for (const [from, to] of forwards) {
          fs.mkdirSync(path.join(out, from), { recursive: true });
          fs.writeFileSync(path.join(out, from, 'index.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><title>This page has moved</title><meta http-equiv="refresh" content="0;url=${to}"><link rel="canonical" href="${web ? new URL(to, web).href : to}"><p>This page has moved. <a href="${to}">Go to the new address</a></p></html>\n`);
        }
        logger.info(`${forwards.length} old address(es) forward to their new page`);
      },
    },
  };
}
