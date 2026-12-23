// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { existsSync } from 'node:fs';

// Dev and build read .env here; production reads it through `npm start`.
if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  site: process.env.SITE_URL || 'http://localhost:4324',
  output: 'server',
  server: { port: 4324 },
  // 60 MB request bodies: the admin accepts short video clips.
  adapter: node({ mode: 'standalone', bodySizeLimit: 60 * 1024 * 1024 }),
  trailingSlash: 'ignore',
  integrations: [react()],
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  vite: { plugins: [tailwindcss()], server: { watch: { ignored: ['**/.data/**', '**/uploads/**', '**/test-results/**'] } } },
});
