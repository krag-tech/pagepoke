// A link remembers what it points to, never the address. Addresses can change; these names can't:
//   page:home          a page            part:plans         a part of the page the link is on
//   page:home#plans    a part of a page  email              the email address
//   url:https://...    another website
import { goodLink } from './rich.ts';

export const anchors = { steps: 'plan', offer: 'offer', team: 'crew', quotes: 'customers', plans: 'fares', contact: 'contact' } as const;
export type Part = keyof typeof anchors;
export type Places = { email: string; pages: Map<string, { address: string; draft: boolean; shown: (part: Part) => boolean }> };

const isPart = (name?: string) => !!name && Object.hasOwn(anchors, name);
/** "page:home#plans" as its two names, or null. */
export function split(to: string): { page: string; part?: Part } | null {
  const m = /^page:([a-z0-9]{1,20})(?:#([a-z]+))?$/.exec(to);
  return m && (!m[2] || isPart(m[2])) ? { page: m[1], part: m[2] as Part | undefined } : null;
}
export const goodTarget = (to: unknown): to is string => typeof to === 'string' && to.length < 500 && (to === 'email' || !!split(to) || (to.startsWith('part:') && isPart(to.slice(5))) || (/^url:https?:\/\//i.test(to) && goodLink(to.slice(4))));

/** Pages are folders on the finished site, so their addresses end with a slash. */
export const slash = (address: string) => (address === '/' ? '/' : `${address}/`);

/** The address to use now. "gone" means it points to something visitors can't see. */
export function place(to: string, places: Places, here: string): { href: string; gone: boolean } {
  if (to === 'email') return { href: `mailto:${places.email}`, gone: false };
  if (to.startsWith('url:')) return { href: to.slice(4), gone: false };
  const { page, part } = to.startsWith('part:') ? { page: here, part: to.slice(5) as Part } : split(to)!;
  const p = places.pages.get(page);
  if (!p) return { href: '/', gone: true };
  const hash = part ? `#${anchors[part]}` : '';
  return { href: page === here && hash ? hash : slash(p.address) + hash, gone: (p.draft && page !== here) || (!!part && !p.shown(part)) };
}
