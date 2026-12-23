/** 1200x630 JPEG share image cut from an activity's or package's hero photo. Many apps do not show WebP previews. */
import type { APIRoute } from 'astro';
import { readFile } from 'node:fs/promises';
import { basename, join, normalize } from 'node:path';
import sharp from 'sharp';
import { getActivity, getPackage } from '@/server/catalog';
import { readStored } from '@/server/storage';

const made = new Map<string, Buffer>();
async function read(src: string, origin: string): Promise<Uint8Array | null> {
  const path = normalize(src);
  if (path.startsWith('/uploads/')) return readStored(basename(path));
  if (!path.startsWith('/images/')) return null;
  for (const f of [join('dist/client', path), join('public', path)]) { const b = await readFile(f).catch(() => null); if (b) return b; }
  // On Vercel the site's own photos are on its CDN, not beside the function.
  const r = process.env.VERCEL ? await fetch(new URL(path, origin)).catch(() => null) : null;
  return r?.ok && r.headers.get('content-type')?.startsWith('image/') ? new Uint8Array(await r.arrayBuffer()) : null;
}
export const GET: APIRoute = async ({ params, redirect, url }) => {
  const slug = params.slug ?? '';
  const hero = ((await getActivity(slug)) ?? (await getPackage(slug)))?.hero;
  if (!hero) return new Response('Not found', { status: 404 });
  let jpg = made.get(hero.src);
  if (!jpg) {
    const file = await read(hero.src, url.origin);
    if (!file) return redirect('/images/og.jpg', 302);
    jpg = await sharp(file).resize(1200, 630, { fit: 'cover', position: 'attention' }).jpeg({ quality: 80, mozjpeg: true }).toBuffer();
    if (made.size > 40) made.clear();
    made.set(hero.src, jpg);
  }
  return new Response(new Uint8Array(jpg), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400, s-maxage=86400' } });
};
