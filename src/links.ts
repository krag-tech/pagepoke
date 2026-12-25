// A link remembers what it points to ("part:plans"), never the address. Addresses can change; these names can't.
import { goodLink } from './rich.ts';

export const anchors = { steps: 'plan', offer: 'offer', team: 'crew', quotes: 'customers', plans: 'fares', contact: 'contact' } as const;
export type Part = keyof typeof anchors;
export const goodTarget = (to: string) => to === 'email' || (to.startsWith('part:') && Object.hasOwn(anchors, to.slice(5))) || (/^url:https?:\/\//i.test(to) && goodLink(to.slice(4)));

/** The address to use now, or null when it points to a part that is hidden. */
export function address(to: string, shown: (part: Part) => boolean, email: string): string | null {
  if (to === 'email') return `mailto:${email}`;
  if (to.startsWith('url:')) return to.slice(4);
  const part = to.slice(5) as Part;
  return shown(part) ? `#${anchors[part]}` : null;
}
