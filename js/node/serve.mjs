// Answers the browser part. Works as (req, res, next) in Vite, Astro, Express, Connect and plain Node servers.
import fs from 'node:fs';
import { EditError, Behind } from './site.mjs';

/** Really from this computer? The name alone can be faked, so look at the connection too, and never say yes on a live server or behind a proxy. */
const local = (req) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host ?? '')
  && /^(127\.|::1$|::ffff:127\.)/.test(req.socket?.remoteAddress ?? '')
  && !['x-forwarded-for', 'x-forwarded-host', 'x-real-ip', 'forwarded', 'via'].some((h) => h in req.headers)
  && process.env.NODE_ENV !== 'production';
const from = (origin) => { try { return new URL(origin).host; } catch { return ''; } };
const script = new URL('../dist/pagepoke.js', import.meta.url);

/** @param {import('./site.mjs').Site} site
 * @param {{ path?: string, allow?: (req: any) => boolean | Promise<boolean> }} options
 * "allow" says who may edit. Without it, only this computer can. */
export function serve(site, { path = '/__edit', allow } = {}) {
  return async (req, res, next) => {
    const url = new URL(req.originalUrl ?? req.url ?? '/', 'http://localhost');
    const answer = (status, data) => { res.statusCode = status; res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(data)); };
    if (url.pathname === `${path}/pagepoke.js`) { res.setHeader('content-type', 'text/javascript; charset=utf-8'); res.setHeader('cache-control', 'no-cache'); res.end(fs.readFileSync(script)); return; }
    if (url.pathname.replace(/\/$/, '') !== path) return next?.();
    try {
      if (!(allow ? await allow(req) : local(req))) return answer(403, { error: 'You may not edit this site.' });
      if (req.method === 'GET') return answer(200, site.state(url.searchParams.get('page') ?? 'home'));
      // Another website open in the same browser must not be able to change this one.
      if (req.method !== 'POST' || !req.headers.origin || from(req.headers.origin) !== req.headers.host || !String(req.headers['content-type']).startsWith('application/json')) return answer(403, { error: 'Not allowed.' });
      let change = req.body; // Express may have read it already
      if (change === undefined || !Object.keys(change ?? {}).length) {
        const chunks = [];
        let size = 0;
        for await (const c of req) { size += c.length; if (size > 8_000_000) return answer(413, { error: 'That is too big.' }); chunks.push(c); }
        try { change = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return answer(400, { error: 'That was not valid JSON.' }); }
      }
      answer(200, site.change(change));
    } catch (e) {
      if (e instanceof EditError) return answer(e instanceof Behind ? 409 : 400, { error: e.message });
      console.error(e);
      answer(500, { error: 'Something went wrong on the server.' });
    }
  };
}

/** Sends visitors of an old address on. Search engines read a 301 as "for good", and browsers check again, because the page may move back one day. */
export function forward(site, { lasting = true } = {}) {
  return (req, res, next) => {
    const { pathname, search } = new URL(req.originalUrl ?? req.url ?? '/', 'http://localhost');
    if (!['GET', 'HEAD'].includes(req.method) || pathname === '/' || pathname.includes('.') || pathname.startsWith('/__')) return next();
    const all = site.forwards();
    const old = pathname.replace(/\/+$/, '');
    if (!Object.hasOwn(all, old)) return next();
    res.writeHead(lasting ? 301 : 302, { location: all[old] + search, 'cache-control': 'no-cache' }).end();
  };
}
