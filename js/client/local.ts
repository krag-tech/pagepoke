// Pagepoke without a server, for a demo or a sample. The content is one object, and changes stay in this browser.
//   window.pagepoke = local({ key: 'my-demo', content, config, draw(content) { ... } });
import { goodTarget } from '../node/links.mjs';

type Json = any;
type Config = { parts?: Record<string, string>; look?: Record<string, { label: string; css?: string; text?: string; choices?: Record<string, string> }>; fields?: Record<string, { label: string }> };
type Options = { key: string; content: Json; config: Config; draw: (content: Json) => void; changed?: (op: string) => void };
const no = (why: string): never => { throw new Error(why); };
const light = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

export function local({ key, content: first, config, draw, changed }: Options) {
  const { parts = {}, look = {}, fields = {} } = config;
  const start = JSON.stringify(first);
  let now = start;
  try {
    // Kept only while the page still has the content it was made from.
    const kept = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (kept?.from === start && kept.now) now = JSON.stringify(kept.now);
  } catch { /* private window */ }
  const past: string[] = [];
  const next: string[] = [];
  const keep = () => { try { if (now === start) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify({ from: start, now: JSON.parse(now) })); } catch { /* full or private */ } };
  const answer = () => ({ undo: past.length > 0, redo: next.length > 0 });
  const colour = (value: unknown, text?: string) => {
    if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) return no('That isn’t a colour.');
    const [a, b] = text ? [light(value), light(text)] : [1, 0];
    if ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 4.5) no('The text on that colour would be hard to read.');
  };

  function change({ op, where, value }: { op: string; where?: string; value?: any }) {
    if (op === 'undo' || op === 'redo') {
      const [from, into] = op === 'undo' ? [past, next] : [next, past];
      const last = from.pop() ?? no(`There is nothing to ${op}.`);
      into.push(now);
      now = last;
    } else {
      if (typeof where !== 'string' || !/^[a-zA-Z]+(\.([a-zA-Z]+|\d{1,3}))*$/.test(where)) return no('That place on the page is not valid.');
      const content = JSON.parse(now);
      const steps = where.split('.');
      const last = steps.pop()!;
      const box = steps.reduce((v, k) => (v && Object.hasOwn(v, k) ? v[k] : undefined), content);
      if (!box || !Object.hasOwn(box, last)) return no('That part is not on the page any more.');
      const link = /^(to|[a-z]\w*To)$/.test(last);
      const list = (): Json[] => (Array.isArray(box) ? box : no('That block is not part of a list.'));
      if (op === 'text') {
        const text = String(value ?? '').replace(/\s+/g, ' ').trim();
        if (typeof box[last] !== 'string' || link || ['look', 'order'].includes(steps[0])) no('Only text can be typed over.');
        if (!text) no('Text can’t be empty. Delete the block instead.');
        if (text.length > 1000) no('That text is too long.');
        box[last] = text;
      } else if (op === 'to') {
        if (!link || !goodTarget(value, parts) || String(value).startsWith('page:')) no('That isn’t a place a link can go. A web address starts with https://');
        box[last] = value;
      } else if (op === 'look') {
        const rule = steps[0] === 'look' ? look[last] : undefined;
        if (!rule) return no('Unknown change.');
        if (rule.choices) { if (!Object.hasOwn(rule.choices, String(value))) no('That choice isn’t here.'); } else colour(value, rule.text);
        box[last] = value;
      } else if (op === 'show') {
        if (last !== 'visible' || steps.length !== 1 || typeof value !== 'boolean') no('Only a whole part can be hidden.');
        box.visible = value;
      } else if (op === 'move') {
        if (!Number.isInteger(value) || value < 0 || value >= list().length) no('It can’t go there.');
        list().splice(value, 0, ...list().splice(Number(last), 1));
      } else if (op === 'copy' && steps[0] !== 'order') {
        list().splice(Number(last) + 1, 0, structuredClone(box[last]));
      } else if (op === 'delete' && steps[0] !== 'order') {
        if (list().length === 1) no('This is the last one. Hide the whole part instead.');
        list().splice(Number(last), 1);
      } else if (op === 'photo') {
        if (!/^(photo|[a-z]\w*Photo)$/.test(last)) no('A picture can’t go there.');
        const kind = ({ iVBOR: 'png', '/9j/4': 'jpeg', UklGR: 'webp' } as Record<string, string>)[String(value).slice(0, 5)] ?? no('Use a JPG, PNG or WebP picture.');
        if (!/^[a-z0-9+/=]+$/i.test(value)) no('Use a JPG, PNG or WebP picture.');
        box[last] = `data:image/${kind};base64,${value}`;
      } else return no('Unknown change.');
      next.length = 0;
      past.push(now);
      now = JSON.stringify(content);
    }
    keep();
    // While you type, the words are on the page already.
    if (op !== 'text') draw(JSON.parse(now));
    changed?.(op);
    return answer();
  }

  function state() {
    const c = JSON.parse(now);
    return {
      id: 'home', pages: [], menu: false, twins: {}, links: [], switches: [], version: '',
      page: {},
      parts: [...new Set([...(c.order ?? []), ...Object.keys(parts)])].filter((n) => c[n]).map((name) => ({ name, title: c[name].title ?? name, visible: c[name].visible !== false, moves: (c.order ?? []).includes(name) })),
      look: Object.entries(look).map(([name, o]) => ({ name, ...o, value: c.look?.[name] })),
      fields: Object.entries(fields).map(([name, o]) => ({ name, label: o.label, value: name.split('.').reduce((v, k) => v?.[k], c) ?? '' })),
      ...answer(),
    };
  }
  if (now !== start) draw(JSON.parse(now));
  return { change, state, content: () => JSON.parse(now), changed: () => now !== start, reset: () => { past.push(now); now = start; keep(); draw(JSON.parse(now)); } };
}
