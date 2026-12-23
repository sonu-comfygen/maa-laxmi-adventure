import type { APIRoute } from 'astro';
import { env } from '@/server/env';
export const GET: APIRoute = () => new Response(`User-agent: *\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${new URL('/sitemap.xml', env.siteUrl).href}\n`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
