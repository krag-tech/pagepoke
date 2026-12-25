// Pagepoke without a server.
import assert from 'node:assert';
import { test } from 'node:test';
import { local } from '../js/dist/local.js';
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
const content = { look: { a: '#ffffff' }, order: ['x', 'y'], hero: { title: 'T', button: 'B', buttonTo: 'part:x' }, x: { visible: true, title: 'X', items: [{ t: '1', photo: '' }, { t: '2', photo: '' }] }, y: { title: 'Y' } };
const config = { parts: { x: 'ex', y: 'why' }, look: { a: { label: 'A', text: '#000000' } } };
test('changes, undo and what is kept', () => {
  let drawn = 0;
  const make = (c = content) => local({ key: 'k', content: c, config, draw: () => { drawn++; } });
  const p = make();
  p.change({ op: 'text', where: 'hero.title', value: ' New\n title ' });
  p.change({ op: 'move', where: 'x.items.0', value: 1 });
  p.change({ op: 'copy', where: 'x.items.0' });
  p.change({ op: 'delete', where: 'x.items.2' });
  p.change({ op: 'move', where: 'order.1', value: 0 });
  p.change({ op: 'to', where: 'hero.buttonTo', value: 'url:https://a.example' });
  p.change({ op: 'photo', where: 'x.items.0.photo', value: 'iVBORw0K' });
  const c = p.content();
  assert.deepEqual([c.hero.title, c.x.items.map((i) => i.t).join(), c.order.join(), c.x.items[0].photo], ['New title', '2,2', 'y,x', 'data:image/png;base64,iVBORw0K']);
  assert.equal(drawn, 6);
  assert.deepEqual(make().content(), c, 'kept for the next visit');
  assert.equal(make({ ...content, extra: 1 }).changed(), false, 'dropped when the page itself changed');
  while (p.state().undo) p.change({ op: 'undo' });
  assert.deepEqual(p.content(), content);
  assert.equal(store.size, 0);
  p.change({ op: 'redo' });
  assert.equal(p.content().hero.title, 'New title');
});
test('refuses bad changes', () => {
  const p = local({ key: 'z', content, config, draw() {} });
  for (const c of [['text', 'hero.title', ''], ['text', '__proto__.x', 'x'], ['text', 'hero.constructor', 'x'], ['text', 'hero.buttonTo', 'x'], ['text', 'hero', 'x'], ['text', 'order.0', 'x'], ['copy', 'order.0'], ['to', 'hero.buttonTo', 'url:javascript:x'], ['to', 'hero.title', 'email'], ['look', 'look.a', '#111111'], ['look', 'look.a', 'red;}'], ['move', 'x.items.0', 5], ['delete', 'hero.title'], ['photo', 'x.items.0.photo', 'PHN2Zz4'], ['photo', 'x.items.0.photo', 'iVBOR"><script>'], ['photo', 'hero.title', 'iVBOR'], ['show', 'x.title', true], ['nope', 'x.title', 1], ['undo']]) assert.throws(() => p.change({ op: c[0], where: c[1], value: c[2] }), undefined, c.join());
  assert.deepEqual(p.content(), content);
});
