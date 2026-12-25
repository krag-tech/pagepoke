// A link remembers what it points to, never the address. Addresses can change; these names can't:
//   page:home          a page            part:plans         a part of the page the link is on
//   page:home#plans    a part of a page  email              the email address
//   url:https://...    another website
const safe = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** An address that is safe to put in href. */
export const goodLink = (url) => /^(https?:\/\/[^\s"<>]+|mailto:[^\s"<>]+|tel:[+\d][\d -]*|#[\w-]+|\/(?!\/)[^\s"<>]*)$/i.test(url);

/** "page:home#plans" as its two names, or null. */
export function split(to) {
  const m = /^page:([a-z0-9]{1,20})(?:#([a-zA-Z]+))?$/.exec(to);
  return m && { page: m[1], part: m[2] };
}

/** Can a link go there? "parts" is the list of part names and their anchors. */
export function goodTarget(to, parts) {
  if (typeof to !== 'string' || to.length >= 500) return false;
  if (to === 'email') return true;
  if (to.startsWith('part:')) return Object.hasOwn(parts, to.slice(5));
  if (/^url:https?:\/\//i.test(to)) return goodLink(to.slice(4));
  const own = split(to);
  return !!own && (!own.part || Object.hasOwn(parts, own.part));
}

/** Pages are folders on a finished static site, so their addresses end with a slash. */
export const slash = (address) => (address === '/' ? '/' : `${address}/`);

/** The address to use now. "gone" means it points to something visitors can't see. */
export function place(to, places, here) {
  if (to === 'email') return { href: `mailto:${places.email}`, gone: false };
  if (to.startsWith('url:')) return { href: to.slice(4), gone: false };
  const { page, part } = to.startsWith('part:') ? { page: here, part: to.slice(5) } : split(to) ?? {};
  const p = places.pages[page];
  if (!p) return { href: '/', gone: true };
  const hash = part ? `#${places.parts[part]}` : '';
  return { href: page === here && hash ? hash : slash(p.address) + hash, gone: (p.draft && page !== here) || (!!part && !p.shown.includes(part)) };
}

/** Bold, italic and links, written as **bold**, *italic* and [words](https://address). Everything else is shown as plain text.
 * A link to one of our own pages is written as [words](page:id). "find" gives its address, or null when visitors can't see it. */
export function rich(text, find = () => null) {
  const kept = [];
  const keep = (html) => `\u0000${kept.push(html) - 1}\u0000`;
  let s = text.replace(/\u0000/g, '').replace(/\\([\\*[\]()])/g, (_, c) => keep(c));
  s = safe(s);
  s = s.replace(/\[([^\][]+)\]\(([^()\s]+)\)/g, (all, words, url) => {
    const own = split(url);
    const href = own ? find(url) : url.replace(/&amp;/g, '&');
    if (href === null) return words;
    return goodLink(href) ? `${keep(`<a href="${safe(href)}">`)}${words}${keep('</a>')}` : all;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, n) => kept[Number(n)]);
}
