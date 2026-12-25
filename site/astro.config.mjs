import fs from 'node:fs';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
// The page uses the same editor file that everyone downloads.
fs.copyFileSync(new URL('../js/dist/pagepoke.js', import.meta.url), new URL('./public/pagepoke.js', import.meta.url));
export default defineConfig({ site: 'https://pagepoke.krag.lk', trailingSlash: 'always', devToolbar: { enabled: false }, integrations: [sitemap()] });
