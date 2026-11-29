import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  integrations: [react()],
  i18n: {
    locales: ['es', 'qu'],
    defaultLocale: 'es',
    routing: { prefixDefaultLocale: false },
  },
  vite: { plugins: [tailwindcss()] },
  output: 'static',
  site: process.env.PUBLIC_SITE_URL || 'http://localhost:4321',
  server: { port: 4321 },
});
