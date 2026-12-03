import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';

const env = loadEnv(
  process.env.NODE_ENV || 'development',
  process.cwd(),
  ''
);

export default defineConfig({
  integrations: [react()],
  i18n: {
    locales: ['es', 'qu'],
    defaultLocale: 'es',
    routing: { prefixDefaultLocale: false },
  },
  vite: { plugins: [tailwindcss()] },
  output: 'static',
  site: env.PUBLIC_SITE_URL || 'http://localhost:3002',
  server: {
    host: env.HOST || '0.0.0.0',
    port: Number(env.PORT) || 3002,
  },
});
