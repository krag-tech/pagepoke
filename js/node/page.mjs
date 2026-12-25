// One page, ready to show. php/src/Page.php does the same for PHP.
//   const page = openPage(site, '/prices', { editing: true });
//   <h1 {...page.edit('hero.title')}>{page.get('hero.title')}</h1>
import { parse } from 'yaml';
import { place, rich, slash } from './links.mjs';

/** Every page, for a list of addresses. Pages that aren't shown yet are left out, unless you are editing. */
export const allPages = (site, { editing = false } = {}) => read(site).pages.filter((p) => editing || !p.draft).map((p) => ({ id: p.id, address: p.address, name: p.name }));

/** The page at this address, or null. */
export function openPage(site, address, { editing = false } = {}) {
  const { shared, pages } = read(site);
  const clean = `/${String(address ?? '').replace(/^\/+|\/+$/g, '')}`;
  const found = pages.find((p) => p.address === clean && (editing || !p.draft));
  return found ? new Page(site.config, shared, pages, found, editing) : null;
}

function read(site) {
  const files = site.read();
  return { shared: parse(files['site.yaml']), pages: Object.entries(files).filter(([f]) => f !== 'site.yaml').map(([f, text]) => ({ old: [], ...parse(text), id: f.slice(6, -5) })) };
}

export class Page {
  constructor(config, shared, pages, data, editing) {
    this.id = data.id;
    this.data = data;
    this.site = shared;
    this.editing = editing;
    this.config = config;
    this.places = { email: shared.email ?? '', parts: config.parts, pages: Object.fromEntries(pages.map((p) => [p.id, { address: p.address, draft: !!p.draft, shown: Object.keys(config.parts).filter((k) => p[k] && p[k].visible !== false) }])) };
  }

  /** What is there now, from the page or from the site. */
  get(where) { const steps = where.split('.'); return steps.reduce((v, k) => (v !== null && typeof v === 'object' && Object.hasOwn(v, k) ? v[k] : undefined), Object.hasOwn(this.data, steps[0]) ? this.data : this.site); }
  /** The places of the blocks in a list: "team.people.0", "team.people.1" */
  each(where) { return (this.get(where) ?? []).map((_, i) => `${where}.${i}`); }
  /** A longer text as HTML, with bold, italic and links. */
  rich(where) { return rich(String(this.get(where) ?? ''), (to) => this.#find(to)); }
  /** The parts to show, in order. */
  parts() { return [...new Set([...(this.data.order ?? []), ...Object.keys(this.config.parts)])].filter((p) => this.places.pages[this.id].shown.includes(p)); }
  /** The menu, without words that lead to something visitors can't see. */
  menu() { return (this.site.nav ?? []).map((n, i) => ({ at: `nav.${i}`, label: n.label, ...place(n.to, this.places, this.id), current: n.to === `page:${this.id}` })).filter((n) => !n.gone || this.editing); }

  /* Marks. Each gives attributes to spread on a tag, and nothing for visitors. */
  edit(where) { return this.#mark({ 'data-edit': where }); }
  editRich(where) { return this.#mark({ 'data-edit': where, 'data-rich': '' }); }
  item(where) { return this.#mark({ 'data-item': where }); }
  photo(where) { return this.#mark({ 'data-photo': where }); }
  part(name) { return { id: this.config.parts[name] ?? name, ...this.#mark({ 'data-part': name }) }; }
  /** A button always needs somewhere to go, so it opens the email when visitors can't see its target. */
  link(where) { const to = String(this.get(where)); return { href: this.#find(to) ?? `mailto:${this.places.email}`, ...this.#mark({ 'data-goes': where, 'data-to': to }) }; }
  /** For the html tag: the colours, and the page's hidden name. */
  html() { const style = Object.entries(this.config.look).filter(([n, o]) => o.css && /^#[0-9a-f]{6}$/i.test(this.site.look?.[n] ?? '')).map(([n, o]) => `${o.css}:${this.site.look[n]}`).join(';'); return { ...(style && { style }), ...this.#mark({ 'data-page': this.id }) }; }

  #mark(marks) { return this.editing ? marks : {}; }
  #find(to) { const p = place(to, this.places, this.id); return p.gone && !this.editing ? null : p.href; }
}

/** Marks as text, for a template that doesn't take objects. */
export const attributes = (o) => Object.entries(o).map(([k, v]) => ` ${k}="${String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])}"`).join('');
export { slash };
