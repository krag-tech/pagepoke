// Adds click-to-edit to "npm run dev". Nothing here is part of the published site.
import { fileURLToPath } from 'node:url';
import { Page } from './save.mjs';

const here = (host) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host ?? '');

export default function editor() {
  return {
    name: 'click-to-edit',
    hooks: {
      'astro:config:setup': ({ command, injectScript }) => {
        if (command === 'dev') injectScript('page', `import ${JSON.stringify(fileURLToPath(new URL('./client.ts', import.meta.url)))};`);
      },
      'astro:server:setup': ({ server }) => {
        const page = new Page(process.cwd());
        server.middlewares.use('/__edit', (req, res) => {
          const answer = (status, data) => { res.statusCode = status; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(data)); };
          // Only this computer, and only this page: another website open in the browser can't reach it.
          const origin = req.headers.origin;
          if (!here(req.headers.host) || (origin && origin !== `http://${req.headers.host}`)) return answer(403, { error: 'Not allowed.' });
          if (req.method === 'GET') return answer(200, page.state());
          if (req.method !== 'POST' || !origin || !String(req.headers['content-type']).startsWith('application/json')) return answer(403, { error: 'Not allowed.' });
          const chunks = [];
          let size = 0;
          req.on('data', (c) => { size += c.length; if (size > 8_000_000) { answer(413, { error: 'That is too big.' }); req.destroy(); } else chunks.push(c); });
          req.on('end', () => {
            try { answer(200, { ...page.change(JSON.parse(Buffer.concat(chunks).toString('utf8'))), undo: page.history.length > 0, redo: page.future.length > 0 }); } catch (e) { answer(400, { error: e.message }); }
          });
        });
      },
    },
  };
}
