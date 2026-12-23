import type { APIRoute } from 'astro';
import { listActivities, listPackages } from '@/server/catalog';
import { env } from '@/server/env';
/** Legal and credit pages carry the date of their text. The rest changes with the catalogue. */
const TEXT = '2026-12-22';
const fixed = ['/privacy', '/terms', '/photo-credits'], moving = ['/', '/activities', '/packages', '/experiences', '/gallery', '/about', '/contact', '/book', '/faqs'];
export const GET: APIRoute = async () => {
  const [activities, packages] = await Promise.all([listActivities(), listPackages()]);
  const newest = [...activities, ...packages].map((r) => r.updatedAt.slice(0, 10)).sort().at(-1) ?? TEXT;
  const entry = (path: string, at: string) => `<url><loc>${new URL(path, env.siteUrl).href}</loc><lastmod>${at}</lastmod></url>`;
  const live = <T extends { seo: { noindex?: boolean } }>(l: T[]) => l.filter((r) => !r.seo.noindex);
  const urls = [...moving.map((p) => entry(p, newest)), ...live(activities).map((a) => entry(`/activities/${a.slug}`, a.updatedAt.slice(0, 10))), ...live(packages).map((p) => entry(`/packages/${p.slug}`, p.updatedAt.slice(0, 10))), ...fixed.map((p) => entry(p, TEXT))];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
};
