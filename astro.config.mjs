import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import pwa from './src/integrations/pwa.mjs';

export default defineConfig({
  site: process.env.SITE_URL || 'https://poweraidc-hub.pages.dev',
  output: 'static',
  integrations: [pwa()],
  vite: {
    plugins: [tailwindcss()],
  },
});
