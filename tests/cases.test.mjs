// Runs tests/cases.json on Node. tests/cases.php runs the same on PHP. "new" is the page that was added last.
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { parse } from 'yaml';
import { Site } from '../js/node/index.mjs';
const here = (f) => new URL(f, import.meta.url);
const trim = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === '/' ? v : v.replace(/\/$/, '')]));
for (const { name, steps } of JSON.parse(fs.readFileSync(here('./cases.json'), 'utf8'))) test(name, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-'));
  fs.cpSync(here('./sample'), `${root}/content`, { recursive: true });
  const site = new Site(root, JSON.parse(fs.readFileSync(here('./sample/pagepoke.json'), 'utf8')));
  const start = site.read();
  let fresh = '';
  const real = (v) => JSON.parse(JSON.stringify(v).replaceAll('page:new', `page:${fresh}`));
  steps.forEach((s, i) => {
    const send = real(s.send);
    for (const k of ['page', 'to']) if (send[k] === 'new') send[k] = fresh;
    const at = `step ${i + 1}: ${JSON.stringify(s.send).slice(0, 90)}`;
    const before = site.read();
    if ('error' in s) { assert.throws(() => site.change(send), (e) => e.constructor.name === 'EditError' && e.message.includes(s.error), at); assert.deepEqual(site.read(), before, at); return; }
    const result = site.change(send);
    fresh = result.go && send.op === 'addPage' ? result.go : fresh;
    for (const [where, value] of Object.entries(real(s.get ?? {}))) { const [f, p] = where.split(' '); const doc = parse(site.read()[f === 'site' ? 'site.yaml' : `pages/${f === 'new' ? fresh : f}.yaml`]); assert.deepEqual(p.split('.').reduce((v, k) => v?.[k], doc) ?? null, value, `${at} ${where}`); }
    for (const [k, v] of Object.entries(s.is ?? {})) assert.equal(result[k], v, `${at} ${k}`);
    if (s.forwards) assert.deepEqual(trim(site.forwards()), s.forwards, at);
  });
  while (site.state().undo) site.change({ op: 'undo' });
  assert.deepEqual(site.read(), start, 'undo everything');
});
test('the panels get the same as in PHP', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-'));
  fs.cpSync(here('./sample'), `${root}/content`, { recursive: true });
  const site = new Site(root, JSON.parse(fs.readFileSync(here('./sample/pagepoke.json'), 'utf8')));
  const { version, ...state } = JSON.parse(JSON.stringify(site.state('shops')));
  for (const p of state.pages) p.at = p.address; // Node pages end with a slash
  if (process.env.WRITE) fs.writeFileSync(here('./state.json'), JSON.stringify(state, null, 1));
  assert.deepEqual(state, JSON.parse(fs.readFileSync(here('./state.json'), 'utf8')));
});
