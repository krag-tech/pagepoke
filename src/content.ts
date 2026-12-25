// Reads content/page.yaml and stops the build when something is missing.
import fs from 'node:fs';
import { parse } from 'yaml';
import { z } from 'astro/zod';
import { goodTarget } from './links';
import { lookSchema } from './look';

const s = z.string().min(1);
const link = z.union([z.literal(''), z.url({ protocol: /^https$/ })]).nullish().transform((v) => v || '');
const target = z.string().refine(goodTarget, 'A link must go to a part of the page, the email or a web address.');
const maybe = z.string().nullish().transform((v) => v ?? '');
const schema = z.object({
  sample: z.boolean().default(false),
  title: s, description: s, brand: s, email: z.email(), formAction: link,
  look: lookSchema,
  order: z.array(z.enum(['steps', 'offer', 'team', 'quotes', 'plans'])).length(5).refine((l) => new Set(l).size === 5, 'Each part must be in the order once.'),
  nav: z.array(z.object({ label: s, to: target })),
  hero: z.object({ title: s, text: s, button: s, buttonTo: target }),
  steps: z.object({ visible: z.boolean(), title: s, items: z.array(z.object({ title: s, text: s })) }),
  offer: z.object({ visible: z.boolean(), title: s, groups: z.array(z.object({ title: s, items: z.array(s) })) }),
  team: z.object({ visible: z.boolean(), title: s, people: z.array(z.object({ name: s, role: s, text: s, photo: maybe })) }),
  quotes: z.object({ visible: z.boolean(), title: s, items: z.array(z.object({ text: s, name: s })) }),
  plans: z.object({ visible: z.boolean(), title: s, text: s, items: z.array(z.object({ name: s, price: s, per: s, best: z.boolean(), button: s, buttonTo: target, features: z.array(s) })) }),
  contact: z.object({ visible: z.boolean(), title: s, text: s, button: s }),
  footer: z.object({ facebook: link, instagram: link, x: link }),
});
export const getPage = () => schema.parse(parse(fs.readFileSync('content/page.yaml', 'utf8')));
