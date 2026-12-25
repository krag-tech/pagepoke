// The poked part of the page as HTML. The build uses it, and the browser uses it again after each change.
import { place, rich } from '../../js/node/links.mjs';
import { config, type Content } from './content';
const safe = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const words = (where: string, text: string) => `data-edit="${where}">${safe(text)}`;
const long = (where: string, text: string) => `data-edit="${where}" data-rich>${rich(text)}`;

export function draw(c: Content): string {
  const places = { email: 'info@krag.lk', parts: config.parts, pages: { home: { address: '/', draft: false, shown: Object.keys(config.parts).filter((p) => c[p as 'does'].visible) } } };
  const items = (part: 'does' | 'links' | 'safe', tag: [string, string]) => c[part].items.map((x, i) => `<div data-item="${part}.items.${i}"><${tag[0]} ${words(`${part}.items.${i}.title`, x.title)}</${tag[0]}><${tag[1]} ${long(`${part}.items.${i}.text`, x.text)}</${tag[1]}></div>`).join('');
  const parts: Record<string, () => string> = {
    does: () => `<section class="does" id="${config.parts.does}" data-part="does"><div class="wrap"><h2 ${words('does.title', c.does.title)}</h2><div class="grid">${items('does', ['h3', 'p'])}</div></div></section>`,
    links: () => `<section class="links" id="${config.parts.links}" data-part="links"><div class="wrap"><h2 ${words('links.title', c.links.title)}</h2><p class="lead" ${long('links.text', c.links.text)}</p><div class="trail">${items('links', ['h3', 'p'])}</div></div></section>`,
    safe: () => `<section class="safe" id="${config.parts.safe}" data-part="safe"><div class="wrap split"><div><h2 ${words('safe.title', c.safe.title)}</h2><p class="lead" ${long('safe.text', c.safe.text)}</p></div><dl>${items('safe', ['dt', 'dd'])}</dl></div></section>`,
  };
  const to = place(c.hero.buttonTo, places, 'home');
  return `<section class="hero"><div class="wrap"><h1 ${words('hero.title', c.hero.title)}</h1><div class="under"><div><p ${long('hero.text', c.hero.text)}</p><div class="go"><button type="button" class="btn start" data-pagepoke>Edit this page</button><a class="btn line" href="${safe(to.gone ? '#main' : to.href)}" ${`data-goes="hero.buttonTo" data-to="${safe(c.hero.buttonTo)}" `}${words('hero.button', c.hero.button)}</a></div></div><div class="tries"><ol aria-label="Things to try" data-tries></ol><button type="button" data-again hidden>Put the page back as it was</button></div></div></div></section>
${c.order.filter((k) => c[k as 'does'].visible).map((k) => parts[k]()).join('\n')}`;
}
export const paint = (c: Content) => ({ '--paint': c.look.paint, '--width': { wide: '125%', normal: '100%', narrow: '70%' }[c.look.letters] ?? '125%', '--tight': c.look.letters === 'narrow' ? '-0.01em' : '-0.035em' });
