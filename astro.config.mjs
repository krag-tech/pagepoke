import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import keystatic from '@keystatic/astro';
import clickToEdit from './editor/integration.mjs';

// Click-to-edit and the editor at /keystatic run only on your computer. The published site is plain files.
const editing = process.argv.includes('dev');

export default defineConfig({
  site: process.env.SITE_URL || 'http://localhost:4321',
  devToolbar: { enabled: false }, // it would cover the Edit button
  integrations: [sitemap(), ...(editing ? [react(), keystatic(), clickToEdit()] : [])],
});
