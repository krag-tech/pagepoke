// The part of Pagepoke that runs in the browser. It knows nothing about the site: everything comes from the marks on the page and from the server.
import css from './editor.css';
import { goodLink } from '../node/links.mjs';

type Part = { name: string; title: string; visible: boolean; moves: boolean };
type State = {
  id: string; parts: Part[]; undo: boolean; redo: boolean; version: string; menu: boolean;
  look: { name: string; label: string; css?: string; choices?: Record<string, string>; value: string }[];
  pages: { id: string; name: string; address: string; at: string; draft: boolean; parts: Part[] }[];
  page: { name: string; address: string; title: string; description: string; draft: boolean; old: string[]; inMenu: boolean };
  twins: { title?: string; description?: string };
  links: { words: string; on: string }[];
  fields: { name: string; label: string; value: string }[];
  switches: { name: string; label: string; value: boolean }[];
};
/** A site without a server sets window.pagepoke before this script runs. Changes then go there and stay in this browser. See local.ts. */
type Host = { change(c: object): any; state(): State };
const host = (window as { pagepoke?: Host }).pagepoke;
/** The page's hidden name. It stays the same when the address changes. */
const PAGE = document.documentElement.dataset.page ?? (host ? 'home' : '');
/** The server answers in the folder this script came from. */
const SERVER = new URL('.', import.meta.url).pathname.replace(/\/$/, '');

const icons: Record<string, string> = {
  undo: 'M9 7 4 12l5 5M4 12h10a6 6 0 0 1 6 6', redo: 'M15 7l5 5-5 5M20 12H10a6 6 0 0 0-6 6', parts: 'M4 6h16M4 12h16M4 18h10', look: 'M12 3a9 9 0 1 0 0 18c2 0 2-2 1-3s0-3 2-3h3a3 3 0 0 0 3-3 9 9 0 0 0-9-9ZM7.500 11h.01M11 7h.01M16 8h.01',
  site: 'M4 12h16M12 4c5 5 5 11 0 16-5-5-5-11 0-16ZM12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z', pages: 'M8 7V3h12v14h-4M4 7h12v14H4Z',
  page: 'M6 3h8l4 4v14H6ZM14 3v4h4M9 12h6M9 16h6', phone: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM11 18h2', copy: 'M9 9h11v11H9ZM5 15H4V4h11v1', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', hide: 'M3 3l18 18M10 6c5-1 9 3 11 6-1 2-2 3-3 4M7 8c-2 1-3 2-4 4 3 5 8 7 13 5', link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1', photo: 'M4 6h16v13H4ZM8 11h.01M5 18l5-5 3 3 3-3 4 4',
};
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = '') => { const e = document.createElement(tag); if (className) e.className = className; if (text) e.textContent = text; return e; };
function icon(name: string) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(s.namespaceURI!, 'path') as SVGPathElement; p.setAttribute('d', icons[name]); s.append(p); return s; }
function button(label: string, name: string, act: () => void, words = false) { const b = make('button', words ? 'ed-words' : ''); b.type = 'button'; if (icons[name]) b.append(icon(name)); if (words) b.append(label); else { b.setAttribute('aria-label', label); b.title = label; } b.onclick = act; return b; }

/* ---------- the pieces of the editor ---------- */
const looks = make('style');
looks.textContent = css;
document.head.append(looks);
const ui = make('div', 'ed');
const ring = make('div', 'ed-ring');
const tint = make('div', 'ed-tint');
const line = make('div', 'ed-line');
const grip = make('button', 'ed-grip');
const menu = make('div', 'ed-menu');
const format = make('div', 'ed-menu ed-format');
const sectionBar = make('div', 'ed-menu ed-section');
const goesBar = make('div', 'ed-menu ed-goes');
const bar = make('div', 'ed-bar');
const panel = make('div', 'ed-panel');
const said = make('span', 'ed-said');
const phone = make('div', 'ed-phone');
grip.type = 'button';
grip.setAttribute('aria-label', 'Move this block, or press for more');
grip.innerHTML = '<svg viewBox="0 0 10 16" aria-hidden="true"><path d="M2.500 3h.01M7.500 3h.01M2.500 8h.01M7.500 8h.01M2.500 13h.01M7.500 13h.01"/></svg>';
said.setAttribute('role', 'status');
ui.append(tint, ring, line, grip, menu, format, sectionBar, goesBar, phone, panel, bar);
document.body.append(ui);

let on = false;
let typing: HTMLElement | null = null;
let over: HTMLElement | null = null;
let block: HTMLElement | null = null;
let picked: HTMLElement | null = null;
let section: HTMLElement | null = null;
let state: State | null = null;

/* ---------- saving ---------- */
// One at a time, so each change is made to what the last one left.
let version = '';
let last: Promise<unknown> = Promise.resolve();
function send(change: object): Promise<any | null> { const next = last.then(() => sendNow(change)); last = next; return next; }
async function sendNow(change: object): Promise<any | null> {
  say('Saving…');
  if (host) {
    try { const data = host.change(change); say('Saved in this browser'); undo.disabled = !data.undo; redo.disabled = !data.redo; return data; } catch (e) { say((e as Error).message, true); return null; }
  }
  try {
    const res = await fetch(SERVER, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ page: PAGE, version, ...change }) });
    const data = await res.json();
    if (!res.ok) { say(data.error, true); return null; }
    say('Saved');
    version = data.version;
    undo.disabled = !data.undo;
    redo.disabled = !data.redo;
    return data;
  } catch { say('Not saved. Is the site still running?', true); return null; }
}
let quiet = 0;
function say(text: string, bad = false) { said.textContent = text; said.classList.toggle('ed-bad', bad); clearTimeout(quiet); if (!bad && text !== 'Saving…') quiet = setTimeout(() => { said.textContent = ''; }, 2600) as unknown as number; }

function clear() {
  state = null;
  hideGoes();
  pick(null);
  for (const el of [ring, tint, grip, format, sectionBar]) el.classList.remove('ed-show');
  typing = over = block = section = null;
}
/** Shows the page as it was saved, without a blank flash or losing the place. */
async function refresh() {
  if (host) { const y = scrollY; clear(); scrollTo({ top: y, behavior: 'instant' }); prepare(); return; } // the host has drawn it already
  const next = new DOMParser().parseFromString(await (await fetch(location.pathname, { cache: 'no-store' })).text(), 'text/html');
  document.title = next.title;
  const y = scrollY;
  clear();
  document.documentElement.setAttribute('style', next.documentElement.getAttribute('style') ?? '');
  const blocks = (d: Document) => [...d.body.children].filter((e) => e.matches('header, main, footer, [data-refresh]'));
  const [mine, theirs] = [blocks(document), blocks(next)];
  // Scripts in the page would not run again, so a page built another way is loaded again as a whole.
  if (!mine.length || mine.length !== theirs.length) { location.reload(); return; }
  mine.forEach((e, i) => e.replaceWith(document.importNode(theirs[i], true)));
  scrollTo({ top: y, behavior: 'instant' });
  prepare();
  for (const f of phone.querySelectorAll('iframe')) f.contentWindow?.location.reload();
}
/** Saves, then shows the result. When the page itself moved, or another page changed, the browser goes there. */
async function change(c: object) {
  const done = await send(c);
  if (!done) return null;
  if (!host && done.at !== location.pathname && `${done.at}` !== `${location.pathname}/`) { sessionStorage.setItem('ed-open', open); location.assign(done.at); } else await refresh();
  return done;
}

/* ---------- text ---------- */
const escape = (s: string) => s.replace(/[\\*[\]]/g, '\\$&');
/** Turns what is on the page back into words with **bold**, *italic* and [links](address). */
function read(node: Node): string {
  let out = '';
  for (const n of node.childNodes) {
    if (n.nodeType === Node.TEXT_NODE) { out += escape(n.textContent ?? ''); continue; }
    if (!(n instanceof HTMLElement)) continue;
    const inside = read(n);
    const [, before, words, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(inside)!;
    const heavy = /^(B|STRONG)$/.test(n.tagName) || Number(n.style.fontWeight) >= 600 || n.style.fontWeight === 'bold';
    const slant = /^(I|EM)$/.test(n.tagName) || n.style.fontStyle === 'italic';
    const to = n.tagName === 'A' ? n.getAttribute('href') ?? '' : '';
    if (!words) out += inside;
    else if (to && goodLink(to)) out += `${before}[${words}](${to})${after}`;
    else if (heavy) out += `${before}**${words}**${after}`;
    else if (slant) out += `${before}*${words}*${after}`;
    else out += inside + (n.tagName === 'BR' ? ' ' : '');
  }
  return out;
}
const words = (el: HTMLElement) => (el.dataset.rich === undefined ? el.textContent ?? '' : read(el)).replace(/\s+/g, ' ').trim();
const was = new WeakMap<HTMLElement, { text: string; html: string }>();
function prepare() {
  for (const el of document.querySelectorAll<HTMLElement>('[data-edit]')) {
    if (on) { el.contentEditable = el.dataset.rich === undefined ? 'plaintext-only' : 'true'; was.set(el, { text: words(el), html: el.innerHTML }); } else el.removeAttribute('contenteditable');
  }
}
async function finish(el: HTMLElement) {
  const old = was.get(el);
  const text = words(el);
  if (!old || text === old.text) return;
  if (await send({ op: 'text', where: el.dataset.edit, value: text })) was.set(el, { text, html: el.innerHTML });
  else el.innerHTML = old.html;
}
document.addEventListener('focusin', (e) => { const el = (e.target as HTMLElement).closest?.<HTMLElement>('[data-edit]'); if (on && el) { typing = el; pick(null); if (el.dataset.goes) void showGoes(el); else hideGoes(); } });
document.addEventListener('focusout', (e) => { const el = (e.target as HTMLElement).closest?.<HTMLElement>('[data-edit]'); if (on && el) { if (typing === el) typing = null; format.classList.remove('ed-show'); void finish(el); } });
document.addEventListener('paste', (e) => { if (on && typing) { e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData?.getData('text/plain') ?? '').replace(/\s+/g, ' ')); } });
document.addEventListener('drop', (e) => { if (on) e.preventDefault(); });

const style = (what: string) => { document.execCommand(what); showFormat(); };
const bold = button('Bold', '', () => style('bold'));
const italic = button('Italic', '', () => style('italic'));
bold.innerHTML = '<b>B</b>';
italic.innerHTML = '<i>I</i>';
let range: Range | null = null;
const address = make('input');
address.placeholder = 'https://';
address.setAttribute('aria-label', 'Link address');
const linkButton = button('Link', 'link', async () => {
  range = getSelection()!.rangeCount ? getSelection()!.getRangeAt(0).cloneRange() : null;
  address.value = around('A')?.getAttribute('href') ?? '';
  const s = state ?? await load();
  choose.replaceChildren(new Option('Choose a page…', ''), ...s.pages.map((p) => new Option(p.name, p.at)));
  choose.hidden = !s.pages.length;
  if (s.pages.some((p) => p.at === address.value)) { choose.value = address.value; address.value = ''; }
  format.classList.add('ed-linking', 'ed-show');
  address.focus();
  format.classList.add('ed-show'); // leaving the text hides this bar
});
const choose = make('select');
choose.setAttribute('aria-label', 'Choose a page');
choose.onchange = () => { address.value = choose.value; saveLink(true); };
format.append(bold, italic, linkButton, choose, address);
for (const b of [bold, italic, linkButton]) b.onmousedown = (e) => e.preventDefault(); // keeps the words selected
const around = (tag: string) => { const n = getSelection()?.anchorNode; return (n instanceof Element ? n : n?.parentElement)?.closest(tag) ?? null; };
address.onkeydown = (e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); saveLink(e.key === 'Enter'); } };
function saveLink(keep: boolean) {
  const el = (range?.commonAncestorContainer instanceof Element ? range.commonAncestorContainer : range?.commonAncestorContainer.parentElement)?.closest<HTMLElement>('[data-edit]');
  let to = address.value.trim();
  if (to && !goodLink(to) && /^[\w-]+(\.[\w-]+)+/.test(to)) to = `https://${to}`;
  if (keep && to && !goodLink(to)) { say('That link isn’t right. Try https://example.com', true); return; }
  format.classList.remove('ed-linking');
  el?.focus();
  if (range) { const s = getSelection()!; s.removeAllRanges(); s.addRange(range); }
  if (keep) document.execCommand(to ? 'createLink' : 'unlink', false, to || undefined);
}
function showFormat() {
  const s = getSelection();
  const show = on && !!typing && typing.dataset.rich !== undefined && !!s && !s.isCollapsed && typing.contains(s.anchorNode);
  if (!format.classList.contains('ed-linking')) format.classList.toggle('ed-show', show);
  if (!show || !s) return;
  bold.setAttribute('aria-pressed', String(document.queryCommandState('bold')));
  italic.setAttribute('aria-pressed', String(document.queryCommandState('italic')));
  put(format, s.getRangeAt(0).getBoundingClientRect());
}
document.addEventListener('selectionchange', showFormat);

/* ---------- where a button or menu word goes ---------- */
let link: HTMLElement | null = null;
const goesTo = make('select');
goesTo.setAttribute('aria-label', 'Goes to');
const web = make('input');
web.placeholder = 'https://';
web.setAttribute('aria-label', 'Web address');
goesBar.append(make('span', '', 'Goes to'), goesTo, web);
async function showGoes(el: HTMLElement) {
  link = el;
  const s = state ?? await load();
  if (link !== el) return;
  const to = el.dataset.to!;
  const group = (label: string, options: HTMLOptionElement[]) => { const g = make('optgroup'); g.label = label; g.append(...options); return g; };
  const parts = (l: Part[], start: string) => l.map((p) => new Option(p.visible ? p.title : `${p.title} (hidden)`, start + p.name));
  const menuWord = el.dataset.goes!.startsWith('nav.');
  // The menu is the same on every page, so its words always say which page a part is on.
  goesTo.replaceChildren(
    ...(menuWord ? [] : [group('On this page', parts(s.parts, 'part:'))]),
    ...(!s.pages.length ? [] : [group('Pages', s.pages.map((p) => new Option(p.draft ? `${p.name} (not shown)` : p.name, `page:${p.id}`)))]),
    ...s.pages.filter((p) => menuWord || p.id !== PAGE).map((p) => group(`Parts of ${p.name}`, parts(p.parts.filter((x) => x.visible || to === `page:${p.id}#${x.name}`), `page:${p.id}#`))),
    group('Somewhere else', [new Option('Send an email', 'email'), new Option('Another website…', 'url:')]),
  );
  goesTo.value = to.startsWith('url:') ? 'url:' : !menuWord && to.startsWith(`page:${PAGE}#`) ? `part:${to.split('#')[1]}` : to;
  web.value = to.startsWith('url:') ? to.slice(4) : '';
  goesBar.classList.toggle('ed-web', to.startsWith('url:'));
  goesBar.classList.add('ed-show');
}
function hideGoes() { link = null; goesBar.classList.remove('ed-show', 'ed-web'); }
async function saveGoes(value: string) { const el = link; if (el && await send({ op: 'to', where: el.dataset.goes, value })) { hideGoes(); await refresh(); } }
goesTo.onchange = () => { const other = goesTo.value === 'url:'; goesBar.classList.toggle('ed-web', other); if (other) web.focus(); else void saveGoes(goesTo.value); };
web.onkeydown = (e) => {
  if (e.key === 'Escape') hideGoes();
  if (e.key !== 'Enter') return;
  e.preventDefault();
  const to = web.value.trim();
  void saveGoes(`url:${/^https?:\/\//i.test(to) ? to : `https://${to}`}`);
};

/* ---------- where things are drawn ---------- */
/** Puts a small bar above a box, or below it when there is no room. */
function put(el: HTMLElement, r: DOMRect, gap = 10) {
  const h = el.offsetHeight || 40;
  const w = el.offsetWidth || 160;
  el.style.transform = `translate(${Math.round(Math.max(8, Math.min(innerWidth - w - 8, r.left)))}px, ${Math.round(r.top - h - gap < 8 ? Math.min(innerHeight - h - 8, r.bottom + gap) : r.top - h - gap)}px)`;
}
function box(el: HTMLElement, r: DOMRect, x: number, y: number) { el.style.transform = `translate(${r.left - x}px, ${r.top - y}px)`; el.style.width = `${r.width + x * 2}px`; el.style.height = `${r.height + y * 2}px`; }
/** The words themselves, not the empty space beside them. */
function tight(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  if (el.matches('.btn') || !el.firstChild) return r;
  const q = document.createRange();
  q.selectNodeContents(el);
  const t = q.getBoundingClientRect();
  return t.width ? new DOMRect(r.left, r.top, Math.min(r.width, Math.max(t.right - r.left, 40)), r.height) : r;
}
function draw() {
  if (!on) return;
  requestAnimationFrame(draw);
  // One ring at a time: the words you type in, or the block you picked.
  const main = typing ?? picked;
  ring.classList.toggle('ed-show', !!main);
  ring.classList.toggle('ed-block-ring', !typing && !!picked);
  if (main) box(ring, typing ? tight(main) : main.getBoundingClientRect(), typing ? 9 : 12, typing ? 5 : 12);
  const soft = over && over !== typing && !dragging && !picked ? over : null;
  tint.classList.toggle('ed-show', !!soft);
  if (soft) box(tint, soft.dataset.edit ? tight(soft) : soft.getBoundingClientRect(), 9, 5);
  const g = picked ?? block;
  grip.classList.toggle('ed-show', !!g);
  if (g && !dragging) { const r = g.getBoundingClientRect(); grip.style.transform = small(r) ? `translate(${r.left + r.width / 2 - 14}px, ${Math.max(2, r.top - 34)}px)` : `translate(${Math.max(4, r.left - (picked ? 50 : 40))}px, ${Math.max(4, r.top - 2)}px)`; }
  if (picked) put(menu, picked.getBoundingClientRect(), 20);
  if (link) { const r = link.getBoundingClientRect(); const h = goesBar.offsetHeight; goesBar.style.transform = `translate(${Math.round(Math.max(8, Math.min(innerWidth - goesBar.offsetWidth - 8, r.left)))}px, ${Math.round(r.bottom + h + 100 > innerHeight ? r.top - h - 14 : r.bottom + 14)}px)`; }
  if (section) { const r = section.getBoundingClientRect(); sectionBar.style.transform = `translate(${Math.min(innerWidth, r.right) - sectionBar.offsetWidth - 8}px, ${Math.max(12, r.top + 12)}px)`; }
}

/* ---------- pointing ---------- */
document.addEventListener('pointermove', (e) => {
  if (!on || dragging || ui.contains(e.target as Node)) return;
  const el = e.target as HTMLElement;
  over = el.closest<HTMLElement>('[data-edit], [data-photo]');
  block = el.closest<HTMLElement>('[data-item]') ?? near(e.clientX, e.clientY);
  const s = el.closest<HTMLElement>('[data-part]');
  if (s !== section) { section = s; sectionBar.classList.toggle('ed-show', !!s); }
});
/** Beside a menu word the handle would cover the next word, so it goes above. */
const small = (r: DOMRect) => r.width < 130 && r.height < 70;
/** Keeps the handle while the pointer travels to it. */
function near(x: number, y: number) { if (!block) return null; const r = block.getBoundingClientRect(); return x > r.left - (small(r) ? 6 : 52) && x < r.right + 6 && y > r.top - (small(r) ? 38 : 8) && y < r.bottom ? block : null; }

function pick(el: HTMLElement | null) {
  picked = el;
  menu.classList.toggle('ed-show', !!el);
  if (!el) return;
  const [a, b] = list(el).map((x) => x.getBoundingClientRect());
  menu.classList.toggle('ed-sideways', !!b && Math.abs(a.top - b.top) < a.height / 2);
}
const list = (el: HTMLElement) => { const start = el.dataset.item!.replace(/\d+$/, ''); return [...document.querySelectorAll<HTMLElement>('[data-item]')].filter((x) => x.dataset.item!.startsWith(start) && /^\d+$/.test(x.dataset.item!.slice(start.length))); };
const at = (el: HTMLElement) => Number(/\d+$/.exec(el.dataset.item!)![0]);
menu.append(
  button('Move back', 'up', () => { if (picked && at(picked) > 0) void change({ op: 'move', where: picked.dataset.item, value: at(picked) - 1 }); }),
  button('Move on', 'down', () => { if (picked && at(picked) < list(picked).length - 1) void change({ op: 'move', where: picked.dataset.item, value: at(picked) + 1 }); }),
  button('Copy', 'copy', () => { if (picked) void change({ op: 'copy', where: picked.dataset.item }); }),
  button('Delete', 'trash', () => { if (picked) void change({ op: 'delete', where: picked.dataset.item }); }),
);
sectionBar.append(
  button('Move this part up', 'up', () => movePart(-1)),
  button('Move this part down', 'down', () => movePart(1)),
  button('Hide this part', 'hide', () => { if (section) void change({ op: 'show', where: `${section.dataset.part}.visible`, value: false }).then((d) => { if (d) say(d.links ? `Hidden. ${d.links === 1 ? 'One link that went' : `${d.links} links that went`} here won’t show it until you bring it back under Parts.` : 'Hidden. Bring it back under Parts.', !!d.links); }); }),
);
async function movePart(by: number) {
  const name = section?.dataset.part;
  const order = (await load()).parts.filter((p) => p.moves).map((p) => p.name);
  const shown = [...document.querySelectorAll<HTMLElement>('[data-part]')].map((s) => s.dataset.part!);
  const next = shown[shown.indexOf(name!) + by];
  if (name && next && order.includes(name) && order.includes(next)) { await change({ op: 'move', where: `order.${order.indexOf(name)}`, value: order.indexOf(next) }); document.querySelector(`[data-part="${name}"]`)?.scrollIntoView({ block: 'center' }); } else say('It can’t move any further.');
}

/* ---------- dragging ---------- */
let dragging: HTMLElement | null = null;
let drop = -1;
grip.addEventListener('pointerdown', (e) => {
  const el = picked ?? block;
  if (!el) return;
  e.preventDefault();
  (document.activeElement as HTMLElement | null)?.blur();
  grip.setPointerCapture(e.pointerId);
  const [x0, y0] = [e.clientX, e.clientY];
  const all = list(el);
  const from = all.indexOf(el);
  const move = (m: PointerEvent) => {
    if (!dragging && Math.hypot(m.clientX - x0, m.clientY - y0) < 5) return;
    if (!dragging) { dragging = el; pick(null); el.classList.add('ed-lifted'); line.classList.add('ed-show'); }
    grip.style.transform = `translate(${m.clientX - 14}px, ${m.clientY - 14}px)`;
    if (m.clientY < 60) scrollBy(0, -14);
    if (m.clientY > innerHeight - 60) scrollBy(0, 14);
    const boxes = all.map((a) => a.getBoundingClientRect());
    // Side by side, or one under the other?
    const row = boxes.length > 1 && Math.abs(boxes[1].top - boxes[0].top) < boxes[0].height / 2;
    let best = 0;
    let far = Infinity;
    boxes.forEach((r, i) => { const d = Math.hypot(m.clientX - (r.left + r.width / 2), m.clientY - (r.top + r.height / 2)); if (d < far) [best, far] = [i, d]; });
    const r = boxes[best];
    const after = row ? m.clientX > r.left + r.width / 2 : m.clientY > r.top + r.height / 2;
    const slot = best + (after ? 1 : 0);
    drop = slot > from ? slot - 1 : slot;
    const [w, h] = row ? [4, r.height] : [r.width, 4];
    line.style.width = `${w}px`;
    line.style.height = `${h}px`;
    line.style.transform = row ? `translate(${(after ? r.right + 8 : r.left - 12)}px, ${r.top}px)` : `translate(${r.left}px, ${(after ? r.bottom + 2 : r.top - 6)}px)`;
  };
  const up = (u: PointerEvent) => {
    grip.removeEventListener('pointermove', move);
    grip.removeEventListener('pointerup', up);
    grip.removeEventListener('pointercancel', up);
    line.classList.remove('ed-show');
    el.classList.remove('ed-lifted');
    const moved = dragging;
    dragging = null;
    if (!moved) { if (u.type === 'pointerup') pick(picked === el ? null : el); return; }
    if (u.type === 'pointerup' && drop !== from && drop >= 0) void change({ op: 'move', where: el.dataset.item, value: drop });
  };
  grip.addEventListener('pointermove', move);
  grip.addEventListener('pointerup', up);
  grip.addEventListener('pointercancel', up);
});
grip.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(picked ? null : block); } });

/* ---------- clicks, photos and keys ---------- */
const file = make('input');
file.type = 'file';
file.accept = 'image/jpeg,image/png,image/webp';
function choosePhoto(where: string) {
  file.onchange = async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    if (f.size > 5_000_000) return say('The picture can be at most 5 MB.', true);
    const url = await new Promise<string>((done) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.readAsDataURL(f); });
    await change({ op: 'photo', where, value: url.split(',')[1] });
  };
  file.click();
}
// While editing, a click means "edit this", not "follow this link" or "send this form".
document.addEventListener('click', (e) => {
  if (!on || ui.contains(e.target as Node)) return;
  const el = e.target as HTMLElement;
  closePanel();
  if (!el.closest('[data-goes]')) hideGoes();
  const photo = el.closest<HTMLElement>('[data-photo]');
  if (photo) { e.preventDefault(); choosePhoto(photo.dataset.photo!); return; }
  if (el.closest('a, button, form')) e.preventDefault();
  if (!el.closest('[data-edit]')) { const b = el.closest<HTMLElement>('[data-item]'); pick(b === picked ? null : b); }
}, true);
document.addEventListener('submit', (e) => { if (on) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
document.addEventListener('keydown', (e) => {
  if (!on || (e.target as HTMLElement).closest('.ed-panel, .ed-format, .ed-goes')) return;
  if (typing) {
    if (e.key === 'Enter') { e.preventDefault(); typing.blur(); }
    if (e.key === 'Escape') { const el = typing; el.innerHTML = was.get(el)!.html; el.blur(); }
    return;
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); void change({ op: e.shiftKey ? 'redo' : 'undo' }); }
  if (e.key === 'Escape') { pick(null); closePanel(); hideGoes(); }
  if (picked && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); void change({ op: 'delete', where: picked.dataset.item }); }
});

/* ---------- the bar and its panels ---------- */
const load = async () => (state = host ? host.state() : await (await fetch(`${SERVER}?page=${PAGE}`)).json() as State);
const field = (label: string, input: HTMLElement) => { const l = make('label', '', label); l.append(input); return l; };
const go = (to: string, then = '') => { sessionStorage.setItem('ed-open', then); location.assign(to); };
/** Saves something from a panel and shows the panel again with what is true now. */
async function again(c: object) { const [name, y] = [open, panel.scrollTop]; const done = await change(c); if (done && open === name) { await load(); show(name); panel.scrollTop = y; } return done; }
function textField(label: string, name: string, value: string, note = '') {
  const i = make(name === 'description' ? 'textarea' : 'input');
  i.value = value;
  i.onchange = async () => { if (!await again({ op: 'text', where: name, value: i.value })) i.value = value; };
  const f = field(label, i);
  if (note) f.append(make('small', 'ed-note', note));
  panel.append(f);
}
const panels: Record<string, () => void> = {
  Parts() {
    for (const p of state!.parts) {
      const c = make('input');
      c.type = 'checkbox';
      c.checked = p.visible;
      c.onchange = () => void change({ op: 'show', where: `${p.name}.visible`, value: c.checked });
      const l = make('label', 'ed-check');
      l.append(c, p.title);
      panel.append(l);
    }
    panel.append(make('p', '', 'To change the order, point at a part and use the arrows at its right.'));
  },
  Look() {
    for (const o of state!.look) {
      if (o.choices) {
        const s = make('select');
        for (const [v, l] of Object.entries(o.choices)) s.append(new Option(l, v, false, o.value === v));
        s.onchange = () => void again({ op: 'look', where: `look.${o.name}`, value: s.value });
        panel.append(field(o.label, s));
        continue;
      }
      const c = make('input');
      c.type = 'color';
      c.value = o.value;
      const paint = (v: string) => { if (o.css) document.documentElement.style.setProperty(o.css, v); };
      c.oninput = () => paint(c.value);
      c.onchange = async () => { if (await send({ op: 'look', where: `look.${o.name}`, value: c.value })) o.value = c.value; else { c.value = o.value; paint(o.value); } };
      const l = make('label', 'ed-row', o.label);
      l.append(c);
      panel.append(l);
    }
  },
  Pages() {
    const l = make('div', 'ed-list');
    for (const p of state!.pages) {
      const a = make('a', '', p.name);
      a.href = p.at;
      a.append(make('small', '', p.draft ? 'Not shown yet' : p.address));
      if (p.id === PAGE) a.setAttribute('aria-current', 'page');
      l.append(a);
    }
    const name = make('input');
    name.maxLength = 60;
    const from = make('select');
    from.append(new Option('An empty page', ''), new Option(`A copy of “${state!.page.name}”`, 'copy'));
    const add = button('Add the page', '', async () => { if (!name.value.trim()) { name.focus(); return say('Give the page a name first.', true); } const done = await send({ op: 'addPage', value: { name: name.value, copy: !!from.value } }); if (done) go(done.at, 'This page'); }, true);
    add.classList.add('ed-do');
    name.onkeydown = (e) => { if (e.key === 'Enter') add.click(); };
    panel.append(l, make('h3', '', 'Add a page'), field('Name', name), field('Start with', from), add);
  },
  'This page'() {
    const { page, twins, links, pages } = state!;
    const first = PAGE === 'home';
    const box = (label: string, on: boolean, c: (v: boolean) => object) => { const i = make('input'); i.type = 'checkbox'; i.checked = on; i.onchange = async () => { if (!await again(c(i.checked))) i.checked = on; }; const l = make('label', 'ed-check'); l.append(i, label); panel.append(l); };
    if (!first) box('Show on the website', !page.draft, (value) => ({ op: 'publish', value }));
    if (state!.menu) box('In the menu', page.inMenu, (value) => ({ op: 'menu', value }));
    textField('Name', 'name', page.name);
    if (!first) {
      const i = make('input');
      i.value = page.address;
      i.spellcheck = false;
      i.onchange = async () => { const done = await again({ op: 'address', value: i.value }); if (!done) i.value = page.address; else if (done.forward) sessionStorage.setItem('ed-say', `Moved. ${done.forward} now forwards here, and every link follows.`); };
      panel.append(field('Address', i));
      if (page.old.length) {
        const l = make('div', 'ed-old');
        l.append(make('span', '', 'These old addresses lead here:'));
        for (const o of page.old) { const row = make('div', '', o); row.append(button(`Stop forwarding ${o}`, 'trash', () => void again({ op: 'forget', value: o }))); l.append(row); }
        panel.append(l);
      }
    }
    textField('Title in Google', 'title', page.title, twins.title && `“${twins.title}” has the same title. Give each page its own.`);
    textField('Description in Google', 'description', page.description, twins.description ? `“${twins.description}” has the same description. Give each page its own.` : page.description ? '' : 'Still empty. Write one before you show this page.');
    if (first) return;
    const remove = button('Delete this page', 'trash', () => {
      const to = make('select');
      to.append(...pages.filter((p) => p.id !== PAGE && !p.draft).map((p) => new Option(p.name, p.id)));
      const sure = button('Delete the page', '', async () => { const done = await send({ op: 'deletePage', to: to.value }); if (done) { sessionStorage.setItem('ed-say', 'Deleted. Undo brings it back.'); go(done.at); } }, true);
      sure.classList.add('ed-do', 'ed-danger');
      const list = make('ul');
      for (const l of links.slice(0, 6)) list.append(make('li', '', `“${l.words}” on ${l.on}`));
      if (links.length > 6) list.append(make('li', '', `and ${links.length - 6} more`));
      remove.replaceWith(make('h3', '', 'Delete this page?'), make('p', '', links.length ? `${links.length === 1 ? 'One link leads' : `${links.length} links lead`} here:` : 'No links lead here.'), list, field('Send its visitors and links to', to), sure);
      sure.scrollIntoView({ block: 'end' });
    }, true);
    remove.classList.add('ed-quiet');
    panel.append(remove);
  },
  Site() {
    for (const f of state!.fields) textField(f.label, f.name, f.value);
    for (const o of state!.switches) {
      const i = make('input');
      i.type = 'checkbox';
      i.checked = o.value;
      i.onchange = () => void again({ op: 'switch', where: o.name, value: i.checked });
      const l = make('label', 'ed-check');
      l.append(i, o.label);
      panel.append(l);
    }
  },
};
let open = '';
function show(name: string) { closePanel(); open = name; panel.replaceChildren(make('h2', '', name)); panels[name](); panel.classList.add('ed-show'); [...bar.querySelectorAll<HTMLElement>('[aria-expanded]')].find((b) => b.dataset.name === name)?.setAttribute('aria-expanded', 'true'); }
const opener = (name: string, i: string) => { const b = button(name, i, async () => { if (open === name) return closePanel(); await load(); show(name); }, true); b.dataset.name = name; b.title = name; b.setAttribute('aria-expanded', 'false'); return b; };
function closePanel() { open = ''; panel.classList.remove('ed-show'); for (const b of bar.querySelectorAll('[aria-expanded]')) b.setAttribute('aria-expanded', 'false'); }
const undo = button('Undo', 'undo', () => void change({ op: 'undo' }));
const redo = button('Redo', 'redo', () => void change({ op: 'redo' }));
const phoneButton = button('Phone', 'phone', () => {
  const show = !phone.classList.contains('ed-show');
  phone.replaceChildren();
  if (show) { const f = make('iframe'); f.name = 'pagepoke-plain'; f.src = location.pathname; f.title = 'The page on a phone'; phone.append(f); }
  phone.classList.toggle('ed-show', show);
  phoneButton.setAttribute('aria-pressed', String(show));
}, true);
phoneButton.dataset.name = 'Phone';
const main = button('Edit this page', '', () => setOn(!on), true);
main.classList.add('ed-main');
const extra = [undo, redo, opener('Pages', 'pages'), opener('This page', 'page'), opener('Parts', 'parts'), opener('Look', 'look'), opener('Site', 'site'), phoneButton];
bar.append(main, ...extra, said);

function setOn(value: boolean) {
  (document.activeElement as HTMLElement | null)?.blur();
  on = value;
  ui.classList.toggle('ed-on', on);
  document.documentElement.classList.toggle('ed-editing', on);
  main.textContent = on ? 'Done' : 'Edit this page';
  for (const b of extra) b.hidden = !on;
  prepare();
  closePanel();
  hideGoes();
  pick(null);
  for (const el of [ring, tint, line, grip, menu, format, sectionBar]) el.classList.remove('ed-show');
  phone.replaceChildren();
  phone.classList.remove('ed-show');
  phoneButton.setAttribute('aria-pressed', 'false');
  over = block = section = null;
  if (on) { sessionStorage.setItem('ed', '1'); draw(); void load().then((s) => {
      version = s.version;
      undo.disabled = !s.undo;
      redo.disabled = !s.redo;
      // Only the panels this site has something for.
      for (const [name, has] of [['Pages', s.pages.length], ['This page', s.pages.length], ['Phone', !host], ['Parts', s.parts.length], ['Look', s.look.length], ['Site', s.fields.length + s.switches.length]] as const) bar.querySelector<HTMLElement>(`[data-name="${name}"]`)!.hidden = !has;
    }); say(sessionStorage.getItem('ed-say') ?? 'Click any text and type');
    const next = sessionStorage.getItem('ed-open');
    sessionStorage.removeItem('ed-say');
    sessionStorage.removeItem('ed-open');
    if (next && panels[next]) void load().then(() => show(next));
  } else { sessionStorage.removeItem('ed'); said.textContent = ''; }
}
// Inside the phone preview, and where there is no page, show it plain.
if (window.name === 'pagepoke-plain' || !PAGE) ui.remove(); else setOn(sessionStorage.getItem('ed') === '1');
// A page can have its own button that starts editing: <button data-pagepoke>.
document.addEventListener('click', (e) => { if (!on && (e.target as HTMLElement).closest?.('[data-pagepoke]')) { e.preventDefault(); setOn(true); } });
