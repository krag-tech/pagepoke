// The Node server on its own, as Express, Vite and others use it.
import assert from 'node:assert';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { forward, serve, Site } from '../js/node/index.mjs';

test('who may do what', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-'));
  fs.cpSync(new URL('./sample', import.meta.url), `${root}/content`, { recursive: true });
  const site = new Site(root, JSON.parse(fs.readFileSync(`${root}/content/pagepoke.json`, 'utf8')));
  site.change({ op: 'address', page: 'shops', value: '/shops' });
  const open = serve(site);
  const login = serve(site, { path: '/edit', allow: (req) => req.headers['x-role'] === 'admin' });
  const server = http.createServer((req, res) => forward(site)(req, res, () => open(req, res, () => login(req, res, () => { res.statusCode = 404; res.end('no'); }))));
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address();
  const ask = (to, method = 'GET', headers = {}, body = undefined) => new Promise((done, bad) => { const r = http.request({ port, host: '127.0.0.1', path: to, method, headers }, (res) => { let text = ''; res.on('data', (c) => { text += c; }).on('end', () => done({ status: res.statusCode, to: res.headers.location, text })); }); r.on('error', bad); r.end(body); });
  const body = JSON.stringify({ op: 'text', where: 'hero.title', value: 'Hi' });
  const mine = { origin: `http://127.0.0.1:${port}`, 'content-type': 'application/json' };
  const status = async (...a) => (await ask(...a)).status;
  assert.equal(await status('/__edit', 'POST', mine, body), 200);
  assert.equal(await status('/__edit', 'POST', { ...mine, origin: 'https://evil.example' }, body), 403);
  assert.equal(await status('/__edit', 'POST', { 'content-type': 'application/json' }, body), 403);
  assert.equal(await status('/__edit', 'POST', { ...mine, 'content-type': 'text/plain' }, body), 403);
  assert.equal(await status('/__edit', 'GET', { host: 'my.site' }), 403, 'without a login, only this computer');
  assert.equal(await status('/__edit', 'POST', mine, '{'), 400);
  assert.equal(await status('/edit', 'GET'), 403);
  assert.equal(await status('/edit', 'GET', { 'x-role': 'admin', host: 'my.site' }), 200);
  assert.equal(await status('/edit', 'POST', { ...mine, 'x-role': 'admin', host: 'my.site', origin: 'https://my.site' }, body), 200);
  assert.equal(await status('/other'), 404);
  assert.ok((await ask('/__edit/pagepoke.js')).text.length > 9000);
  const old = await ask('/online-shops/?a=1');
  assert.deepEqual([old.status, old.to], [301, '/shops/?a=1']);
  server.close();
});
