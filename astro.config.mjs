import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import keystatic from '@keystatic/astro';
import pagepoke from './editor/integration.mjs';

// The editors run only on your computer. The published site is plain files.
const editing = process.argv.includes('dev');

export default defineConfig({
  site: process.env.SITE_URL || 'http://localhost:4321',
  devToolbar: { enabled: false }, // it would cover the Edit button
  integrations: [sitemap(), ...(editing ? [react(), keystatic()] : []), pagepoke()],
});
