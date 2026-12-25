import fs from 'node:fs';
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
// The page uses the same editor file that everyone downloads.
fs.copyFileSync(new URL('../js/dist/pagepoke.js', import.meta.url), new URL('./public/pagepoke.js', import.meta.url));
const share = 'https://pagepoke.krag.lk/share.jpg';
export default defineConfig({
  site: 'https://pagepoke.krag.lk',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  integrations: [
    starlight({
      title: 'Pagepoke',
      description: 'A small editor that sits on your own website.',
      favicon: '/favicon.svg',
      disable404Route: true,
      customCss: ['./src/styles/docs.css'],
      social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/krag-tech/pagepoke' }],
      head: [{ tag: 'meta', attrs: { property: 'og:image', content: share } }, { tag: 'meta', attrs: { name: 'twitter:image', content: share } }],
      sidebar: [
        { label: 'Start', items: ['docs', 'docs/astro', 'docs/php', 'docs/karch', 'docs/node'] },
        { label: 'Using it', items: ['docs/editing', 'docs/pages'] },
        { label: 'Building with it', items: ['docs/marks', 'docs/content', 'docs/settings', 'docs/demo'] },
        { label: 'Going live', items: ['docs/safety', 'docs/going-live', 'docs/problems'] },
      ],
    }),
  ],
});
