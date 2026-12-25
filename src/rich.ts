// Bold, italic and links, written as **bold**, *italic* and [words](https://address). Everything else is shown as plain text.
const safe = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const goodLink = (url: string) => /^(https?:\/\/[^\s"<>]+|mailto:[^\s"<>]+|tel:[+\d][\d -]*|#[\w-]+|\/(?!\/)[^\s"<>]*)$/i.test(url);

/** A link to one of our own pages is written as [words](page:id). "find" gives its address, or null when visitors can't see it. */
export const ownLink = /^page:[a-z0-9]{1,20}(#[a-z]+)?$/;
export function rich(text: string, find: (to: string) => string | null = () => null): string {
  const kept: string[] = [];
  const keep = (html: string) => `\u0000${kept.push(html) - 1}\u0000`;
  let s = text.replace(/\u0000/g, '').replace(/\\([\\*[\]()])/g, (_, c) => keep(c));
  s = safe(s);
  s = s.replace(/\[([^\][]+)\]\(([^()\s]+)\)/g, (all, words, url) => {
    const href = ownLink.test(url) ? find(url) : url;
    if (href === null) return words;
    return goodLink(href.replace(/&amp;/g, '&')) ? `${keep(`<a href="${href}">`)}${words}${keep('</a>')}` : all;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, n) => kept[Number(n)]);
}
