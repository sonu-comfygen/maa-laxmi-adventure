import { readdirSync } from 'node:fs';
import sharp from 'sharp';
import { expect, test } from 'vitest';
import { request, staff, useDatabase } from './helpers';
import { MAX_UPLOAD_BYTES, MAX_VIDEO_BYTES, parseRange, serveUpload } from '@/server/uploads';
import { GET, POST } from '@/pages/api/admin/upload';

const { uploads } = useDatabase('uploads');
const user = staff('editor');
const send = (raw: Buffer, type: string) => request(POST, { user, raw, type });
const jpeg = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: '#0a7' } }).withExif({ IFD0: { Copyright: 'secret-owner' } }).jpeg().toBuffer();
const mp4 = (brand = 'isom', size = 2000) => { const b = Buffer.alloc(size, 7); b.writeUInt32BE(24, 0); b.write('ftyp', 4, 'latin1'); b.write(brand, 8, 'latin1'); return b; };
const webm = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 1, 0x42, 0x82, 0x84]), Buffer.from('webm'), Buffer.alloc(500, 3)]);

test('a photo becomes three clean WebP sizes', async () => {
  const r = await send(await jpeg(2400, 1600), 'image/jpeg');
  expect(r.data).toMatchObject({ src: expect.stringMatching(/^\/uploads\/[a-f0-9]{32}\.webp$/), width: 2000 });
  const name = r.data.src.slice(9);
  for (const [suffix, width] of [['', 2000], ['-1200', 1200], ['-640', 640]] as const) {
    const res = await serveUpload(name.replace('.webp', `${suffix}.webp`), null), file = Buffer.from(await res.arrayBuffer());
    expect([res.headers.get('content-type'), res.headers.get('x-content-type-options'), (await sharp(file).metadata()).width]).toEqual(['image/webp', 'nosniff', width]);
    expect(file.includes('secret-owner')).toBe(false);
  }
  expect((await request(GET, { method: 'GET', user })).data.photos[0].src).toBe(r.data.src);
});
test('files that only claim to be photos are refused', async () => {
  const before = readdirSync(uploads).length;
  expect((await send(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'), 'image/svg+xml')).status).toBe(415);
  expect((await send(Buffer.from('<!doctype html><script>alert(1)</script>'.padEnd(200)), 'image/jpeg')).status).toBe(415);
  expect((await send((await jpeg(800, 600)).subarray(0, 900), 'image/jpeg')).status).toBe(422);
  expect((await send(await jpeg(100, 100), 'image/jpeg')).data.error.code).toBe('too_small');
  expect((await send(await jpeg(800, 600), 'application/octet-stream')).status).toBe(415);
  expect((await send(Buffer.alloc(MAX_UPLOAD_BYTES + 1), 'image/jpeg')).status).toBe(413);
  expect(readdirSync(uploads)).toHaveLength(before);
});
test('clips are recognised by their content, not their name', async () => {
  const clip = mp4(), a = await send(clip, 'video/mp4'), b = await send(webm, 'video/mp4');
  expect(a.data.src).toMatch(/^\/uploads\/[a-f0-9]{32}\.mp4$/);
  expect(b.data.src).toMatch(/\.webm$/);
  const whole = await serveUpload(a.data.src.slice(9), null);
  expect([whole.status, whole.headers.get('content-type'), whole.headers.get('accept-ranges')]).toEqual([200, 'video/mp4', 'bytes']);
  expect(Buffer.from(await whole.arrayBuffer()).equals(clip)).toBe(true);
  const before = readdirSync(uploads).length;
  for (const bad of [mp4('qt  '), mp4('avif'), Buffer.from('<html>'.padEnd(300)), Buffer.alloc(10)]) expect((await send(bad, 'video/mp4')).status).toBe(415);
  expect((await send(mp4('isom', MAX_VIDEO_BYTES + 1), 'video/mp4')).status).toBe(413);
  expect(readdirSync(uploads)).toHaveLength(before);
});
test('a player can ask for part of a clip', async () => {
  const clip = Buffer.concat([mp4(), Buffer.from('END')]), name = (await send(clip, 'video/mp4')).data.src.slice(9);
  const part = await serveUpload(name, 'bytes=2000-');
  expect([part.status, part.headers.get('content-range'), part.headers.get('content-length'), await part.text()]).toEqual([206, 'bytes 2000-2002/2003', '3', 'END']);
  const past = await serveUpload(name, 'bytes=9999-');
  expect([past.status, past.headers.get('content-range')]).toEqual([416, 'bytes */2003']);
  expect([parseRange('bytes=0-0', 10), parseRange('bytes=-3', 10), parseRange('bytes=4-99', 10), parseRange('bytes=5-2', 10), parseRange('items=1-2', 10), parseRange(null, 10)]).toEqual([{ start: 0, end: 0 }, { start: 7, end: 9 }, { start: 4, end: 9 }, 'bad', null, null]);
});
test('only finished uploads can be read', async () => {
  for (const name of [undefined, '../../.env', '.abc.part', 'a.webp', `${'a'.repeat(32)}.webp`, `${'a'.repeat(32)}.mp4`, `${'a'.repeat(32)}.html`]) expect((await serveUpload(name, null)).status).toBe(404);
  expect((await request(POST, { raw: mp4(), type: 'video/mp4' })).status).toBe(401);
});
test('without a lasting disk (Vercel) uploads live in the database', async () => {
  const before = readdirSync(uploads).length;
  process.env.UPLOAD_STORE = 'database';
  try {
    const photo = await send(await jpeg(1600, 1000), 'image/jpeg'), clip = mp4('isom', 700_000), video = await send(clip, 'video/mp4');
    for (const s of ['', '-1200', '-640']) {
      const res = await serveUpload(photo.data.src.slice(9).replace('.webp', `${s}.webp`), null);
      expect([res.status, (await sharp(Buffer.from(await res.arrayBuffer())).metadata()).format]).toEqual([200, 'webp']);
    }
    const name = video.data.src.slice(9), part = await serveUpload(name, 'bytes=300000-300099');
    expect([part.status, part.headers.get('content-range')]).toEqual([206, 'bytes 300000-300099/700000']);
    expect(Buffer.from(await part.arrayBuffer()).equals(clip.subarray(300_000, 300_100))).toBe(true);
    expect(Buffer.from(await (await serveUpload(name, null)).arrayBuffer()).equals(clip)).toBe(true);
    const list = (await request(GET, { method: 'GET', user })).data;
    expect([list.photos[0].src, list.clips]).toEqual([photo.data.src, [video.data.src]]);
    expect((await serveUpload(`${'0'.repeat(32)}.webp`, null)).status).toBe(404);
    expect(readdirSync(uploads)).toHaveLength(before);
  } finally { delete process.env.UPLOAD_STORE; }
});
