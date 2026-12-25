// Reads content/site.yaml and content/pages, and stops the build when something is wrong.
import fs from 'node:fs';
import { parse } from 'yaml';
import { z } from 'astro/zod';
import { goodTarget as good, split, type Places } from 'pagepoke';
import { parts, type Part } from './parts';
import { lookSchema } from './look';

const s = z.string().min(1);
const goodTarget = (to: string) => good(to, parts);
const link = z.union([z.literal(''), z.url({ protocol: /^https$/ })]).nullish().transform((v) => v || '');
const target = z.string().refine(goodTarget, 'A link must go to a page, a part of a page, the email or a web address.');
const maybe = z.string().nullish().transform((v) => v ?? '');
const address = z.string().regex(/^\/([a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*){0,2})?$/, 'An address looks like /prices');

const siteSchema = z.object({
  sample: z.boolean().default(false),
  brand: s, email: z.email(), formAction: link,
  look: lookSchema,
  nav: z.array(z.object({ label: s, to: target.refine((t) => !t.startsWith('part:'), 'The menu is on every page, so write the page too: page:home#plans') })),
  footer: z.object({ facebook: link, instagram: link, x: link }),
});
const pageSchema = z.object({
  name: s, address, old: z.array(address).default([]), draft: z.boolean().default(false),
  title: s, description: maybe,
  order: z.array(z.enum(['steps', 'offer', 'team', 'quotes', 'plans'])).length(5).refine((l) => new Set(l).size === 5, 'Each part must be in the order once.'),
  hero: z.object({ title: s, text: s, button: s, buttonTo: target }),
  steps: z.object({ visible: z.boolean(), title: s, items: z.array(z.object({ title: s, text: s })) }),
  offer: z.object({ visible: z.boolean(), title: s, groups: z.array(z.object({ title: s, items: z.array(s) })) }),
  team: z.object({ visible: z.boolean(), title: s, people: z.array(z.object({ name: s, role: s, text: s, photo: maybe })) }),
  quotes: z.object({ visible: z.boolean(), title: s, items: z.array(z.object({ text: s, name: s })) }),
  plans: z.object({ visible: z.boolean(), title: s, text: s, items: z.array(z.object({ name: s, price: s, per: s, best: z.boolean(), button: s, buttonTo: target, features: z.array(s) })) }),
  contact: z.object({ visible: z.boolean(), title: s, text: s, button: s }),
});
export type Page = z.infer<typeof pageSchema> & { id: string };

function check<T>(file: string, schema: z.ZodType<T>, data: unknown): T {
  const r = schema.safeParse(data);
  if (!r.success) throw new Error(`${file}\n${z.prettifyError(r.error)}`);
  return r.data;
}

export function getSite() {
  const load = (file: string) => parse(fs.readFileSync(file, 'utf8'));
  const raw = load('content/site.yaml');
  const site = check('content/site.yaml', siteSchema, raw);
  const files = fs.readdirSync('content/pages').filter((f) => f.endsWith('.yaml')).sort();
  const raws = files.map((f) => load(`content/pages/${f}`));
  const pages: Page[] = files.map((f, i) => ({ ...check(`content/pages/${f}`, pageSchema, raws[i]), id: f.slice(0, -5) }));

  const home = pages.find((p) => p.id === 'home');
  if (!home || home.address !== '/' || home.draft) throw new Error('content/pages/home.yaml must exist, have the address / and be shown.');
  const taken = new Map<string, string>();
  for (const [from, page] of [...pages.map((p) => [p.address, p] as const), ...pages.flatMap((p) => p.old.map((o) => [o, p] as const))]) {
    if (taken.has(from)) throw new Error(`Two pages use the address ${from}: ${taken.get(from)} and ${page.id}.`);
    taken.set(from, page.id);
  }
  for (const [, to] of JSON.stringify([raw, raws]).matchAll(/(?:"|\]\()(page:[^\s")]*)(?:"|\))/g)) if (!pages.some((p) => p.id === split(to)?.page && good(to, parts))) throw new Error(`A link goes to ${to}, and that page does not exist.`);

  const places: Places = { email: site.email, parts, pages: Object.fromEntries(pages.map((p) => [p.id, { address: p.address, draft: p.draft, shown: (Object.keys(parts) as Part[]).filter((k) => p[k].visible) }])) };
  return { ...site, pages, places };
}
