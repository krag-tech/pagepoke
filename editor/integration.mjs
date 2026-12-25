// Adds click-to-edit to "npm run dev", and makes old addresses forward. Nothing of the editor is part of the published site.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Site } from './save.mjs';

const here = (host) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host ?? '');

export default function editor() {
  return {
    name: 'pagepoke',
    hooks: {
      'astro:config:setup': ({ command, injectScript }) => {
        if (command === 'dev') injectScript('page', `import ${JSON.stringify(fileURLToPath(new URL('./client.ts', import.meta.url)))};`);
      },
      // While editing, pages come and go. Looking them up on every visit means a new page opens at once.
      'astro:route:setup': ({ route }) => { if (process.argv.includes('dev') && route.component.endsWith('[...path].astro')) route.prerender = false; },
      'astro:server:setup': ({ server }) => {
        const site = new Site(process.cwd());
        server.middlewares.use((req, res, next) => {
          const { pathname } = new URL(req.url ?? '/', 'http://localhost');
          const to = pathname !== '/' && !pathname.includes('.') && !pathname.startsWith('/__') && req.method === 'GET' ? site.forwards()[pathname.replace(/\/+$/, '')] : undefined;
          if (!to) return next();
          // Not a lasting forward here: the browser would remember it while the addresses still change.
          res.writeHead(302, { location: to, 'cache-control': 'no-store' }).end();
        });
        server.middlewares.use('/__edit', (req, res) => {
          const answer = (status, data) => { res.statusCode = status; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(data)); };
          // Only this computer, and only this page: another website open in the browser can't reach it.
          const origin = req.headers.origin;
          if (!here(req.headers.host) || (origin && origin !== `http://${req.headers.host}`)) return answer(403, { error: 'Not allowed.' });
          if (req.method === 'GET') return answer(200, site.state(new URL(req.url ?? '/', 'http://localhost').searchParams.get('page') ?? 'home'));
          if (req.method !== 'POST' || !origin || !String(req.headers['content-type']).startsWith('application/json')) return answer(403, { error: 'Not allowed.' });
          const chunks = [];
          let size = 0;
          req.on('data', (c) => { size += c.length; if (size > 8_000_000) { answer(413, { error: 'That is too big.' }); req.destroy(); } else chunks.push(c); });
          req.on('end', () => {
            try { answer(200, { ...site.change(JSON.parse(Buffer.concat(chunks).toString('utf8'))), undo: site.history.length > 0, redo: site.future.length > 0 }); } catch (e) { answer(400, { error: e.message }); }
          });
        });
      },
      // Old addresses: a real 301 where the host reads _redirects (Cloudflare, Netlify), and a page that forwards everywhere else.
      'astro:build:done': ({ dir, logger }) => {
        const out = fileURLToPath(dir);
        const forwards = Object.entries(new Site(process.cwd()).forwards());
        if (!forwards.length) return;
        fs.appendFileSync(path.join(out, '_redirects'), forwards.map(([from, to]) => `${from} ${to} 301\n${from}/ ${to} 301\n`).join(''));
        for (const [from, to] of forwards) {
          const full = process.env.SITE_URL ? new URL(to, process.env.SITE_URL).href : to;
          fs.mkdirSync(path.join(out, from), { recursive: true });
          fs.writeFileSync(path.join(out, from, 'index.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><title>This page has moved</title><meta http-equiv="refresh" content="0;url=${to}"><link rel="canonical" href="${full}"><p>This page has moved. <a href="${to}">Go to the new address</a></p></html>\n`);
        }
        logger.info(`${forwards.length} old address(es) forward to their new page`);
      },
    },
  };
}
