// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import vercel from '@astrojs/vercel';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { existsSync } from 'node:fs';

// Dev and build read .env here; production reads it through `npm start`.
if (existsSync('.env')) process.loadEnvFile('.env');

// Vercel sets VERCEL while it builds. Everywhere else the site is one Node server.
const onVercel = Boolean(process.env.VERCEL);
const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;

export default defineConfig({
  site: process.env.SITE_URL || vercelUrl || 'http://localhost:4324',
  output: 'server',
  server: { port: 4324 },
  // 60 MB request bodies: the admin accepts short video clips.
  adapter: onVercel ? vercel({ maxDuration: 30 }) : node({ mode: 'standalone', bodySizeLimit: 60 * 1024 * 1024 }),
  trailingSlash: 'ignore',
  integrations: [react()],
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  vite: {
    plugins: [tailwindcss()],
    // Vercel refuses request bodies over 4.5 MB: the admin then shrinks photos before sending them.
    define: { 'import.meta.env.PUBLIC_SMALL_UPLOADS': JSON.stringify(onVercel) },
    server: { watch: { ignored: ['**/.data/**', '**/uploads/**', '**/test-results/**'] } },
  },
});
