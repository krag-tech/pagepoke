// Changes content/site.yaml and content/pages. No web code here, so it can be tested alone.
// php/src/Site.php does the same for PHP. tests/cases.json runs on both, so change them together.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { isScalar, isSeq, parseDocument, visit } from 'yaml';
import { goodTarget, slash, split } from './links.mjs';

// What only the panels may change.
const KEPT = ['look', 'order', 'address', 'old', 'draft'];
const ADDRESS = /^\/[a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*){0,2}$/;
const PICTURES = [['png', [0x89, 0x50, 0x4e, 0x47]], ['jpg', [0xff, 0xd8, 0xff]], ['webp', [0x52, 0x49, 0x46, 0x46]]];
const RICH_LINK = /(\]\()([^()\s]+)(\))/g;
const light = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const slug = (words) => words.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9/]+/g, '-').split('/').map((s) => s.replace(/^-+|-+$/g, '')).filter(Boolean).join('/');
export class EditError extends Error {}
export class Behind extends EditError {}
const no = (why) => { throw new EditError(why); };
const stamp = (files) => crypto.createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0, 16);

const isLink = (key) => /^(to|[a-z]\w*To)$/.test(key);

/** The files as they are now, plus the changes that are about to be saved. */
class Draft {
  constructor(files) { this.files = files; this.docs = new Map(); this.touched = new Set(); }
  get ids() { return [...new Set([...Object.keys(this.files), ...this.docs.keys()])].filter((f) => f.startsWith('pages/') && this.docs.get(f) !== null).map((f) => f.slice(6, -5)); }
  doc(file) { if (!this.docs.has(file)) { if (this.files[file] === undefined) no('That page is not here any more. Reload and try again.'); this.docs.set(file, parseDocument(this.files[file])); } return this.docs.get(file); }
  page(id) { return this.doc(`pages/${id}.yaml`); }
  get site() { return this.doc('site.yaml'); }
  edit(doc) { for (const [file, d] of this.docs) if (d === doc) this.touched.add(file); return doc; }
  add(id, text) { this.docs.set(`pages/${id}.yaml`, parseDocument(text)); return this.edit(this.page(id)); }
  remove(id) { this.docs.set(`pages/${id}.yaml`, null); this.touched.add(`pages/${id}.yaml`); }
  /** Calls you with every link on the site. Return a string to change where it goes. */
  links(each) {
    for (const [doc, id] of [[this.site, null], ...this.ids.map((id) => [this.page(id), id])]) {
      visit(doc, {
        Pair: (_, pair, parents) => {
          if (!isScalar(pair.value) || typeof pair.value.value !== 'string') return;
          const key = pair.key.value;
          const set = (value) => { if (value !== undefined && value !== pair.value.value) { pair.value.value = value; this.edit(doc); } };
          // The words of "buttonTo" are in "button", and the words of "to" are in "label".
          if (isLink(key)) set(each(pair.value.value, { id, words: String(parents.at(-1).get(key === 'to' ? 'label' : key.slice(0, -2)) ?? '') }));
          if (key === 'text') set(pair.value.value.replace(RICH_LINK, (all, a, to, z) => { const next = split(to) && each(to, { id, words: 'a link in a text' }); return next ? a + next + z : all; }));
        },
      });
    }
  }
}

export class Site {
  /** @param {string} root the project folder
   * @param {object | string} config the settings, or the file they are in: 'pagepoke.json' */
  constructor(root, config = {}) {
    this.root = root;
    if (typeof config === 'string') config = JSON.parse(fs.readFileSync(path.join(root, config), 'utf8'));
    this.config = { parts: {}, look: {}, fields: {}, switches: {}, reserved: [], ...config };
    this.dir = path.join(root, this.config.content ?? 'content');
    this.photos = path.join(root, this.config.public ?? 'public', 'photos');
    this.history = [];
    this.future = [];
  }

  get reserved() { return ['404', 'photos', ...this.config.reserved]; }

  /** What a new empty page starts with. */
  get start() { const f = path.join(this.dir, 'new-page.yaml'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : no('Add content/new-page.yaml first. A new page starts with it.'); }

  read() {
    const names = ['site.yaml', ...fs.readdirSync(path.join(this.dir, 'pages')).filter((f) => /^[a-z0-9]{1,20}\.yaml$/.test(f)).sort().map((f) => `pages/${f}`)];
    return Object.fromEntries(names.map((f) => [f, fs.readFileSync(path.join(this.dir, f), 'utf8')]));
  }

  write(files) {
    for (const [name, text] of Object.entries(files)) {
      const file = path.join(this.dir, name);
      if (text === null) { fs.rmSync(file, { force: true }); continue; }
      fs.writeFileSync(`${file}.new`, text);
      fs.renameSync(`${file}.new`, file);
    }
  }

  /** Where the editor should be after a change: the same page, or the one that changed. */
  at(id, changed) {
    const files = this.read();
    const pages = changed.filter((f) => f.startsWith('pages/'));
    const mine = `pages/${id}.yaml`;
    const stay = files[mine] && (!pages.length || pages.includes(mine) || changed.includes('site.yaml'));
    const file = stay ? mine : pages.find((f) => files[f]) ?? 'pages/home.yaml';
    return slash(String(parseDocument(files[file]).get('address')));
  }

  /** Turns "team.people.0.name" into steps, and only accepts places that exist. */
  find(draft, id, where) {
    if (typeof where !== 'string' || !/^[a-zA-Z]+(\.([a-zA-Z]+|\d{1,3}))*$/.test(where)) no('That place on the page is not valid.');
    const steps = where.split('.').map((s) => (/^\d+$/.test(s) ? Number(s) : s));
    const doc = draft.page(id).has(steps[0]) ? draft.page(id) : draft.site;
    if (!doc.hasIn(steps)) no('That part is not on the page any more. Reload and try again.');
    return { doc, steps };
  }

  change(request) {
    const { op, where, value, page: id = 'home', to } = request ?? {};
    if (typeof id !== 'string' || !/^[a-z0-9]{1,20}$/.test(id)) no('That page is not valid.');
    const now = this.read();
    // Two people, or two tabs: never change something that isn't what they saw.
    if (request.version && request.version !== stamp(now)) throw new Behind('The site was changed somewhere else. Reload to see it.');
    if (op === 'undo' || op === 'redo') {
      const [from, into, side] = op === 'undo' ? [this.history, this.future, 'before'] : [this.future, this.history, 'after'];
      const last = from.at(-1) ?? no(`There is nothing to ${op}.`);
      const expected = last[side === 'before' ? 'after' : 'before'];
      if (Object.entries(expected).some(([f, text]) => (now[f] ?? null) !== text)) { this.history = []; this.future = []; no(`Something else changed these files, so ${op} can’t be used here.`); }
      from.pop();
      into.push(last);
      this.write(last[side]);
      return { at: this.at(id, Object.keys(last[side])), ...this.after() };
    }
    const files = now;
    const draft = new Draft(files);
    draft.page(id); // the page must exist
    const act = Object.hasOwn(ops, op ?? '') ? ops[op] : no('Unknown change.');
    const result = act.call(this, draft, { id, where, value, to }) ?? {};
    const after = Object.fromEntries([...draft.touched].map((f) => [f, draft.docs.get(f)?.toString({ lineWidth: 0, flowCollectionPadding: false }) ?? null]));
    const before = Object.fromEntries(Object.keys(after).map((f) => [f, files[f] ?? null]));
    if (Object.keys(after).length) {
      this.write(after);
      this.future = [];
      this.history.push({ before, after });
      if (this.history.length > 100) this.history.shift();
    }
    return { at: this.at(result.go ?? id, []), ...result, ...this.after() };
  }

  after() { return { undo: this.history.length > 0, redo: this.future.length > 0, version: stamp(this.read()) }; }

  /** Old addresses and where they lead now, like { "/fares": "/prices/" }. */
  forwards() {
    const all = Object.entries(this.read()).filter(([f]) => f !== 'site.yaml').map(([, text]) => parseDocument(text).toJS());
    return Object.fromEntries(all.filter((p) => !p.draft).flatMap((p) => (p.old ?? []).map((o) => [o, slash(p.address)])));
  }

  /** What the panels need to know. */
  state(id = 'home') {
    const files = this.read();
    if (!files[`pages/${id}.yaml`]) id = 'home';
    const site = parseDocument(files['site.yaml']).toJS();
    const pages = Object.keys(files).filter((f) => f !== 'site.yaml').map((f) => ({ id: f.slice(6, -5), ...parseDocument(files[f]).toJS() })).sort((a, b) => (b.id === 'home') - (a.id === 'home') || a.name.localeCompare(b.name));
    const page = pages.find((p) => p.id === id);
    const parts = (p) => [...new Set([...(p.order ?? []), ...Object.keys(this.config.parts)])].filter((name) => p[name]).map((name) => ({ name, title: p[name].title ?? name, visible: p[name].visible !== false, moves: (p.order ?? []).includes(name) }));
    const here = [];
    new Draft(files).links((to, from) => { if (split(to)?.page === id && from.id !== id) here.push({ words: from.words, on: from.id ? pages.find((p) => p.id === from.id).name : 'the menu' }); });
    return {
      id,
      parts: parts(page),
      pages: pages.map((p) => ({ id: p.id, name: p.name, address: p.address, at: slash(p.address), draft: !!p.draft, parts: parts(p) })),
      look: Object.entries(this.config.look).map(([name, o]) => ({ name, ...o, value: site.look?.[name] })),
      page: { name: page.name, address: page.address, title: page.title, description: page.description ?? '', draft: !!page.draft, old: page.old ?? [], inMenu: (site.nav ?? []).some((n) => n.to === `page:${id}`) },
      twins: { title: pages.find((p) => p.id !== id && p.title === page.title)?.name, description: pages.find((p) => p.id !== id && page.description && p.description === page.description)?.name },
      links: here,
      fields: Object.entries(this.config.fields).map(([name, o]) => ({ name, label: o.label, value: name.split('.').reduce((v, k) => v?.[k], site) ?? '' })),
      switches: Object.entries(this.config.switches).map(([name, label]) => ({ name, label, value: !!site[name] })),
      menu: Array.isArray(site.nav),
      ...this.after(),
    };
  }
}

const menu = (draft) => { const nav = draft.site.get('nav', true); return isSeq(nav) ? nav : no('This site has no menu to change.'); };
const list = (doc, steps, why) => { const l = doc.getIn(steps.slice(0, -1), true); return isSeq(l) && typeof steps.at(-1) === 'number' ? l : no(why); };
const strings = (doc, key) => (doc.get(key)?.toJSON() ?? []);
/** An address belongs to one page. A page that uses it now wins from an old address elsewhere. */
function claim(draft, address, id) {
  for (const other of draft.ids) {
    const doc = draft.page(other);
    if (other !== id && doc.get('address') === address) no(`“${doc.get('name')}” already uses ${address}.`);
  }
  for (const other of draft.ids) {
    const doc = draft.page(other);
    const old = strings(doc, 'old');
    if (old.includes(address)) draft.edit(doc).set('old', doc.createNode(old.filter((o) => o !== address)));
  }
}
const remember = (doc, addresses) => doc.set('old', doc.createNode([...new Set([...strings(doc, 'old'), ...addresses])].filter((a) => a !== doc.get('address'))));
/** People may type or pick one of our own addresses in a text. Keep the page instead, so the link survives a new address. */
function ownLinks(draft, text, anchors) {
  return text.replace(RICH_LINK, (all, a, to, z) => {
    if (!to.startsWith('/') || /\.\w+$/.test(to)) return all;
    const [where, hash] = to.split('#');
    const address = where.replace(/\/+$/, '') || '/';
    const page = draft.ids.find((i) => draft.page(i).get('address') === address) ?? draft.ids.find((i) => strings(draft.page(i), 'old').includes(address)) ?? no(`There is no page at ${address}`);
    const part = Object.keys(anchors).find((k) => anchors[k] === hash);
    return `${a}page:${page}${part ? `#${part}` : ''}${z}`;
  });
}

const ops = {
  text(draft, { id, where, value }) {
    const { doc, steps } = this.find(draft, id, where);
    const node = doc.getIn(steps, true);
    if (!isScalar(node) || typeof node.value === 'boolean') no('Only text can be typed over.');
    let text = String(value ?? '').replace(/\s+/g, ' ').trim();
    if (isLink(String(steps.at(-1)))) no('Choose where a link goes from the list.');
    if (KEPT.includes(steps[0])) no('Use the panels for that.');
    const rule = doc === draft.site ? this.config.fields[where] ?? {} : {};
    if (!text && !rule.optional) no(where === 'description' ? 'Google needs a description of this page.' : 'Text can’t be empty. Delete the block instead.');
    if (text && rule.kind === 'https' && !/^https:\/\/[^\s]+$/.test(text)) no('Write a full address that starts with https://');
    if (rule.kind === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) no('That email address isn’t right.');
    if (text.length > (where === 'name' ? 60 : 1000)) no('That text is too long.');
    if (steps.at(-1) === 'text') text = ownLinks(draft, text, this.config.parts);
    draft.edit(doc).setIn(steps, text);
    return { text };
  },
  to(draft, { id, where, value }) {
    const { doc, steps } = this.find(draft, id, where);
    if (!isLink(String(steps.at(-1)))) no('That isn’t a link.');
    if (!goodTarget(value, this.config.parts) || (steps[0] === 'nav' && value.startsWith('part:'))) no('That isn’t a place a link can go. A web address starts with https://');
    if (split(value) && !draft.ids.includes(split(value).page)) no('That page is not here any more.');
    draft.edit(doc).setIn(steps, value);
  },
  look(draft, { id, where, value }) {
    const { doc, steps } = this.find(draft, id, where);
    if (steps[0] !== 'look' || steps.length !== 2) no('Unknown change.');
    const rule = this.config.look[steps[1]] ?? no('Unknown change.');
    if (rule.choices) {
      if (typeof value !== 'string' || !Object.hasOwn(rule.choices, value)) no('That choice isn’t here.');
    } else {
      if (!/^#[0-9a-f]{6}$/i.test(value ?? '')) no('That isn’t a colour.');
      // "text" is the colour of the words that stand on this one.
      const [a, b] = rule.text ? [light(value), light(rule.text)] : [1, 0];
      if ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 4.5) no('The text on that colour would be hard to read.');
    }
    draft.edit(doc).setIn(steps, value);
  },
  switch(draft, { where, value }) {
    if (typeof value !== 'boolean') no('That is only on or off.');
    if (typeof where !== 'string' || !Object.hasOwn(this.config.switches, where)) no('Unknown change.');
    draft.edit(draft.site).set(where, value);
  },
  show(draft, { id, where, value }) {
    const { doc, steps } = this.find(draft, id, where);
    if (steps.length !== 2 || steps[1] !== 'visible' || typeof value !== 'boolean') no('Only a whole part can be hidden.');
    draft.edit(doc).setIn(steps, value);
    let links = 0;
    draft.links((to, from) => { if ((to === `part:${steps[0]}` && from.id === id) || to === `page:${id}#${steps[0]}`) links++; });
    return { links };
  },
  move(draft, { id, where, value }) {
    const { doc, steps } = this.find(draft, id, where);
    if (steps[0] === 'old') no('It can’t go there.');
    const l = list(doc, steps, 'It can’t go there.');
    if (!Number.isInteger(value) || value < 0 || value >= l.items.length) no('It can’t go there.');
    const [item] = l.items.splice(steps.at(-1), 1);
    l.items.splice(value, 0, item);
    draft.edit(doc);
  },
  copy(draft, { id, where }) {
    const { doc, steps } = this.find(draft, id, where);
    if (['old', 'order'].includes(steps[0])) no('That can’t be copied.');
    const l = list(doc, steps, 'That block is not part of a list.');
    l.items.splice(steps.at(-1) + 1, 0, l.items[steps.at(-1)].clone());
    draft.edit(doc);
  },
  delete(draft, { id, where }) {
    const { doc, steps } = this.find(draft, id, where);
    if (['old', 'order'].includes(steps[0])) no('That can’t be deleted here.');
    const l = list(doc, steps, 'That block is not part of a list.');
    if (l.items.length === 1) no(steps[0] === 'nav' ? 'The menu needs at least one word.' : 'This is the last one. Hide the whole part instead.');
    l.items.splice(steps.at(-1), 1);
    draft.edit(doc);
  },
  photo(draft, { id, where, value }) {
    const { doc, steps } = this.find(draft, id, where);
    if (!/^(photo|[a-z]\w*Photo)$/.test(steps.at(-1))) no('A picture can’t go there.');
    const bytes = Buffer.from(String(value ?? ''), 'base64');
    const kind = PICTURES.find(([, start]) => start.every((b, i) => bytes[i] === b));
    if (!kind || (kind[0] === 'webp' && bytes.subarray(8, 12).toString() !== 'WEBP')) no('Use a JPG, PNG or WebP picture.');
    if (bytes.length > 5_000_000) no('The picture can be at most 5 MB.');
    const photo = `/photos/${crypto.randomBytes(8).toString('hex')}.${kind[0]}`;
    fs.mkdirSync(this.photos, { recursive: true });
    fs.writeFileSync(path.join(this.photos, path.basename(photo)), bytes);
    draft.edit(doc).setIn(steps, photo);
    return { photo };
  },

  /* ---------- whole pages ---------- */
  addPage(draft, { id, value }) {
    const name = String(value?.name ?? '').replace(/\s+/g, ' ').trim();
    if (!name || name.length > 60) no('Give the page a short name.');
    if (draft.ids.length >= 200) no('That is the most pages this site can have.');
    const base = `/${slug(name.replaceAll('/', ' ')).slice(0, 60).replace(/-+$/, '') || 'page'}`;
    // Old addresses are taken too, so a new page never breaks a forward by accident.
    const taken = new Set(draft.ids.flatMap((i) => [draft.page(i).get('address'), ...strings(draft.page(i), 'old')]));
    let address = base;
    for (let n = 2; taken.has(address) || this.reserved.includes(address.slice(1)); n++) address = `${base}-${n}`;
    const fresh = `p${crypto.randomBytes(5).toString('hex')}`;
    const doc = draft.add(fresh, value?.copy ? draft.files[`pages/${id}.yaml`] : this.start);
    const brand = draft.site.get('brand');
    for (const [k, v] of Object.entries({ name, address, draft: true, title: brand ? `${name} | ${brand}` : name })) doc.set(k, v);
    if (doc.hasIn(['hero', 'title'])) doc.setIn(['hero', 'title'], name);
    // Without "old", nobody has seen this page yet, so changing its address needs no forward.
    doc.delete('old');
    if (value?.copy) doc.set('description', ''); // the same description twice is bad for Google
    else doc.commentBefore = null;
    return { go: fresh };
  },
  address(draft, { id, value }) {
    if (id === 'home') no('The first page always has the address /');
    const typed = String(value ?? '').trim().replace(/^https?:\/\/[^/]+/i, '');
    const address = `/${slug(typed)}`;
    if (!ADDRESS.test(address) || address.length > 100) no('Use letters a to z, numbers and dashes, like /prices');
    if (this.reserved.includes(address.split('/')[1])) no('That address is used by the site itself.');
    const doc = draft.page(id);
    const before = doc.get('address');
    if (address === before) return {};
    claim(draft, address, id);
    draft.edit(doc).set('address', address);
    if (doc.has('old')) remember(doc, [before]);
    return { address, forward: doc.has('old') ? before : undefined };
  },
  forget(draft, { id, value }) {
    const doc = draft.page(id);
    const old = strings(doc, 'old');
    if (!old.includes(value)) no('That old address is not here.');
    draft.edit(doc).set('old', doc.createNode(old.filter((o) => o !== value)));
  },
  publish(draft, { id, value }) {
    if (id === 'home') no('The first page is always on the website.');
    if (typeof value !== 'boolean') no('That is only on or off.');
    const doc = draft.page(id);
    if (value) {
      if (!doc.get('description')) no('First write a description for Google.');
      for (const other of draft.ids) for (const key of ['title', 'description']) if (other !== id && draft.page(other).get(key) === doc.get(key)) no(`“${draft.page(other).get('name')}” has the same ${key}. Google needs a different one here.`);
      if (!doc.has('old')) doc.set('old', doc.createNode([]));
    }
    draft.edit(doc).set('draft', !value);
  },
  menu(draft, { id, value }) {
    const nav = menu(draft);
    const mine = (n) => n.get('to') === `page:${id}`;
    if (value === true) { if (!nav.items.some(mine)) nav.items.push(draft.site.createNode({ label: String(draft.page(id).get('name')), to: `page:${id}` })); } else if (value === false) {
      if (nav.items.every(mine)) no('The menu needs at least one word.');
      nav.items = nav.items.filter((n) => !mine(n));
    } else no('That is only on or off.');
    draft.edit(draft.site);
  },
  /** Deletes a page. Its addresses and the links to it lead to another page from now on. */
  deletePage(draft, { id, to }) {
    if (id === 'home') no('The first page can’t be deleted.');
    if (to === id || !draft.ids.includes(to)) no('Choose where visitors should go instead.');
    const gone = draft.page(id);
    const target = draft.page(to);
    if (target.get('draft')) no('Choose a page that is on the website.');
    const nav = isSeq(draft.site.get('nav', true)) ? menu(draft) : { items: [] };
    const keep = nav.items.filter((n) => split(String(n.get('to')))?.page !== id);
    if (keep.length && keep.length < nav.items.length) { nav.items = keep; draft.edit(draft.site); }
    const addresses = gone.has('old') ? [gone.get('address'), ...strings(gone, 'old')] : [];
    draft.remove(id);
    let links = 0;
    draft.links((t) => { if (split(t)?.page === id) { links++; return `page:${to}`; } });
    if (addresses.length) remember(draft.edit(target), addresses);
    return { go: to, links };
  },
};
