// Changes content/page.yaml for the click-to-edit editor. No web code here, so it can be tested alone.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { isScalar, isSeq, parseDocument } from 'yaml';

const MAY_BE_EMPTY = /^(formAction|footer\.\w+)$/;
const light = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const PARTS = ['steps', 'offer', 'team', 'quotes', 'plans', 'contact'];
const goodTarget = (to) => typeof to === 'string' && to.length < 500 && (to === 'email' || (to.startsWith('part:') && PARTS.includes(to.slice(5))) || /^url:https?:\/\/[^\s"<>]+$/i.test(to));
const PICTURES = [['png', [0x89, 0x50, 0x4e, 0x47]], ['jpg', [0xff, 0xd8, 0xff]], ['webp', [0x52, 0x49, 0x46, 0x46]]];

export class Page {
  constructor(root) {
    this.root = root;
    this.file = path.join(root, 'content/page.yaml');
    this.history = [];
    this.future = [];
  }

  /** Turns "team.people.0.name" into steps, and only accepts places that exist. */
  steps(doc, where) {
    if (typeof where !== 'string' || !/^[a-zA-Z]+(\.([a-zA-Z]+|\d{1,3}))*$/.test(where)) throw new Error('That place on the page is not valid.');
    const steps = where.split('.').map((s) => (/^\d+$/.test(s) ? Number(s) : s));
    if (!doc.hasIn(steps)) throw new Error('That part is not on the page any more. Reload and try again.');
    return steps;
  }

  change(request) {
    const before = fs.readFileSync(this.file, 'utf8');
    const doc = parseDocument(before);
    const { op, where, value } = request ?? {};
    if (op === 'undo') {
      const last = this.history.pop();
      if (last === undefined) throw new Error('There is nothing to undo.');
      this.future.push(before);
      this.write(last);
      return {};
    }
    if (op === 'redo') {
      const next = this.future.pop();
      if (next === undefined) throw new Error('There is nothing to redo.');
      this.history.push(before);
      this.write(next);
      return {};
    }
    let result = {};
    if (op === 'text') {
      const steps = this.steps(doc, where);
      const node = doc.getIn(steps, true);
      if (!isScalar(node) || typeof node.value === 'boolean') throw new Error('Only text can be typed over.');
      const text = String(value ?? '').replace(/\s+/g, ' ').trim();
      if (/(^|\.)(to|buttonTo)$/.test(where)) throw new Error('Choose where a link goes from the list.');
      if (/^(look|order)\b/.test(where)) throw new Error('Use the Look or Parts panel for that.');
      if (!text && !MAY_BE_EMPTY.test(where)) throw new Error('Text can’t be empty. Delete the block instead.');
      if (text && MAY_BE_EMPTY.test(where) && !/^https:\/\/[^\s]+$/.test(text)) throw new Error('Write a full address that starts with https://');
      if (where === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) throw new Error('That email address isn’t right.');
      if (text.length > 1000) throw new Error('That text is too long.');
      doc.setIn(steps, text);
      result = { text };
    } else if (op === 'to') {
      const steps = this.steps(doc, where);
      if (!['to', 'buttonTo'].includes(steps.at(-1))) throw new Error('That isn’t a link.');
      if (!goodTarget(value)) throw new Error('That isn’t a place a link can go. A web address starts with https://');
      doc.setIn(steps, value);
    } else if (op === 'look') {
      const steps = this.steps(doc, where);
      if (steps[0] !== 'look' || steps.length !== 2) throw new Error('Unknown change.');
      if (steps[1] === 'letters') {
        if (!['road', 'soft', 'strong'].includes(value)) throw new Error('Those letters aren’t here.');
      } else {
        if (!/^#[0-9a-f]{6}$/i.test(value ?? '')) throw new Error('That isn’t a colour.');
        // The page writes dark blue text on all three colours.
        if ((light(value) + 0.05) / (light('#0f2747') + 0.05) < 4.5) throw new Error('Too dark: the text on it would be hard to read.');
      }
      doc.setIn(steps, value);
    } else if (op === 'show') {
      const steps = this.steps(doc, where);
      if (steps.at(-1) !== 'visible' || typeof value !== 'boolean') throw new Error('Only a whole part can be hidden.');
      doc.setIn(steps, value);
    } else if (op === 'move') {
      const steps = this.steps(doc, where);
      const at = steps.at(-1);
      const list = doc.getIn(steps.slice(0, -1), true);
      if (!isSeq(list) || typeof at !== 'number' || !Number.isInteger(value) || value < 0 || value >= list.items.length) throw new Error('It can’t go there.');
      const [item] = list.items.splice(at, 1);
      list.items.splice(value, 0, item);
    } else if (op === 'copy' || op === 'delete') {
      const steps = this.steps(doc, where);
      const at = steps.at(-1);
      const list = doc.getIn(steps.slice(0, -1), true);
      if (!isSeq(list) || typeof at !== 'number') throw new Error('That block is not part of a list.');
      if (op === 'copy') list.items.splice(at + 1, 0, list.items[at].clone());
      if (op === 'delete') {
        if (list.items.length === 1) throw new Error('This is the last one. Hide the whole part instead.');
        list.items.splice(at, 1);
      }
    } else if (op === 'photo') {
      const steps = this.steps(doc, where);
      if (steps.at(-1) !== 'photo') throw new Error('A picture can’t go there.');
      const bytes = Buffer.from(String(value ?? ''), 'base64');
      const kind = PICTURES.find(([, start]) => start.every((b, i) => bytes[i] === b));
      if (!kind || (kind[0] === 'webp' && bytes.subarray(8, 12).toString() !== 'WEBP')) throw new Error('Use a JPG, PNG or WebP picture.');
      if (bytes.length > 5_000_000) throw new Error('The picture can be at most 5 MB.');
      const name = `/photos/${crypto.randomBytes(8).toString('hex')}.${kind[0]}`;
      fs.mkdirSync(path.join(this.root, 'public/photos'), { recursive: true });
      fs.writeFileSync(path.join(this.root, 'public', name), bytes);
      doc.setIn(steps, name);
      result = { photo: name };
    } else throw new Error('Unknown change.');
    this.future = [];
    this.history.push(before);
    if (this.history.length > 100) this.history.shift();
    this.write(doc.toString({ lineWidth: 0, flowCollectionPadding: false }));
    return result;
  }

  write(text) {
    fs.writeFileSync(`${this.file}.new`, text);
    fs.renameSync(`${this.file}.new`, this.file);
  }

  /** What the panels need. */
  state() {
    const page = parseDocument(fs.readFileSync(this.file, 'utf8')).toJS();
    return {
      parts: [...page.order, 'contact'].map((name) => ({ name, title: page[name].title, visible: page[name].visible })),
      look: page.look,
      page: { title: page.title, description: page.description, brand: page.brand, email: page.email, formAction: page.formAction ?? '', ...Object.fromEntries(Object.entries(page.footer).map(([k, v]) => [`footer.${k}`, v ?? ''])) },
      undo: this.history.length > 0,
      redo: this.future.length > 0,
    };
  }
}
