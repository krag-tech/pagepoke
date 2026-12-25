// Bold, italic and links, written as **bold**, *italic* and [words](https://address). Everything else is shown as plain text.
const safe = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const goodLink = (url: string) => /^(https?:\/\/[^\s"<>]+|mailto:[^\s"<>]+|tel:[+\d][\d -]*|#[\w-]+|\/(?!\/)[^\s"<>]*)$/i.test(url);

export function rich(text: string): string {
  const kept: string[] = [];
  const keep = (html: string) => `\u0000${kept.push(html) - 1}\u0000`;
  let s = text.replace(/\u0000/g, '').replace(/\\([\\*[\]()])/g, (_, c) => keep(c));
  s = safe(s);
  s = s.replace(/\[([^\][]+)\]\(([^()\s]+)\)/g, (all, words, url) => (goodLink(url.replace(/&amp;/g, '&')) ? `${keep(`<a href="${url}">`)}${words}${keep('</a>')}` : all));
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, n) => kept[Number(n)]);
}
