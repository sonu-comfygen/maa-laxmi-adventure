/** 1200x630 JPEG share image cut from an activity's or package's hero photo. Many apps do not show WebP previews. */
import type { APIRoute } from 'astro';
import { readFile } from 'node:fs/promises';
import { basename, join, normalize } from 'node:path';
import sharp from 'sharp';
import { getActivity, getPackage } from '@/server/catalog';
import { env } from '@/server/env';

const made = new Map<string, Buffer>();
async function read(src: string): Promise<Buffer | null> {
  const path = normalize(src);
  const files = path.startsWith('/uploads/') ? [join(env.uploadDir, basename(path))] : path.startsWith('/images/') ? [join('dist/client', path), join('public', path)] : [];
  for (const f of files) { const b = await readFile(f).catch(() => null); if (b) return b; }
  return null;
}
export const GET: APIRoute = async ({ params, redirect }) => {
  const slug = params.slug ?? '';
  const hero = ((await getActivity(slug)) ?? (await getPackage(slug)))?.hero;
  if (!hero) return new Response('Not found', { status: 404 });
  let jpg = made.get(hero.src);
  if (!jpg) {
    const file = await read(hero.src);
    if (!file) return redirect('/images/og.jpg', 302);
    jpg = await sharp(file).resize(1200, 630, { fit: 'cover', position: 'attention' }).jpeg({ quality: 80, mozjpeg: true }).toBuffer();
    if (made.size > 40) made.clear();
    made.set(hero.src, jpg);
  }
  return new Response(new Uint8Array(jpg), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400' } });
};
