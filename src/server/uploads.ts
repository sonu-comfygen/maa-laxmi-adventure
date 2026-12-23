/**
 * Photo and clip uploads. A photo is never kept as sent: it is decoded, checked and re-encoded, so nothing but pixels reaches storage.
 * A clip is kept as sent, but only when its first bytes are really MP4 or WebM, under a random name and a fixed content type.
 */
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { ApiError } from './http';
import { listFiles, readStored, saveFiles, saveStream, storedSize, streamStored } from './storage';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_PIXELS = 50_000_000;
/** Same three widths and names as Photo.astro. */
const SIZES = [{ suffix: '', width: 2000 }, { suffix: '-1200', width: 1200 }, { suffix: '-640', width: 640 }] as const;
const FILE = /^[a-f0-9]{32}(-1200|-640)?\.webp$/;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const VIDEO = /^[a-f0-9]{32}\.(mp4|webm)$/;
export type Upload = { src: string; width: number; height: number };

const contentType = (r: Request) => (r.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase();
export const isVideoRequest = (r: Request): boolean => contentType(r).startsWith('video/');
/** The file is the whole request body. Passes the bytes on and stops at the cap, so a missing or false Content-Length cannot fill the memory or the disk. */
async function* capped(request: Request, cap: number, tooBig: () => ApiError): AsyncGenerator<Uint8Array> {
  if (Number(request.headers.get('content-length') ?? 0) > cap) throw tooBig();
  let size = 0;
  for await (const chunk of (request.body ?? []) as AsyncIterable<Uint8Array>) { size += chunk.byteLength; if (size > cap) throw tooBig(); yield chunk; }
}
export async function readUpload(request: Request): Promise<Buffer> {
  if (!contentType(request).startsWith('image/')) throw new ApiError(415, 'Use a JPEG, PNG, WebP or AVIF photo.', 'bad_type');
  const chunks: Uint8Array[] = [];
  for await (const c of capped(request, MAX_UPLOAD_BYTES, () => new ApiError(413, 'This photo is larger than 10 MB. Export a smaller copy and try again.', 'too_large'))) chunks.push(c);
  if (!chunks.length) throw new ApiError(400, 'Choose a photo to upload.', 'no_file');
  return Buffer.concat(chunks);
}
/** First bytes only. sharp would also open SVG, PDF, GIF and TIFF, so those are turned away before it sees them. */
function looksAllowed(b: Buffer): boolean {
  if (b.length < 16) return false;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return true;
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return true;
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return true;
  return b.toString('latin1', 4, 8) === 'ftyp' && ['avif', 'avis', 'mif1'].includes(b.toString('latin1', 8, 12));
}
export async function saveUpload(input: Buffer): Promise<Upload> {
  const wrongType = () => new ApiError(415, 'Use a JPEG, PNG, WebP or AVIF photo.', 'bad_type');
  if (!looksAllowed(input)) throw wrongType();
  const open = () => sharp(input, { limitInputPixels: MAX_PIXELS, failOn: 'error' });
  const meta = await open().metadata().catch((e: Error) => { throw /pixel limit/i.test(e.message) ? new ApiError(422, 'This photo has too many pixels. Export it at 6000 px wide or less.', 'too_many_pixels') : wrongType(); });
  const ok = ['jpeg', 'png', 'webp', 'avif'].includes(meta.format as string) || (meta.format === 'heif' && meta.compression === 'av1');
  if (!ok) throw wrongType();
  if (meta.width * meta.height > MAX_PIXELS) throw new ApiError(422, 'This photo has too many pixels. Export it at 6000 px wide or less.', 'too_many_pixels');
  if (Math.min(meta.width, meta.height) < 200) throw new ApiError(422, 'This photo is too small. Use one at least 1200 px wide.', 'too_small');

  // rotate() applies the camera orientation; metadata (location, camera, names) is dropped because it is never copied.
  const out = await Promise.all(SIZES.map(async (s) => ({ ...s, ...(await open().rotate().resize({ width: s.width, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true })) })))
    .catch(() => { throw new ApiError(422, 'This photo is damaged and could not be read.', 'damaged'); });
  const name = randomBytes(16).toString('hex');
  await saveFiles(out.map((o) => ({ name: `${name}${o.suffix}.webp`, data: o.data })));
  return { src: `/uploads/${name}.webp`, width: out[0].info.width, height: out[0].info.height };
}

/* ---------- clips ---------- */
/** MP4 brands that browsers play. "qt" is a phone's .mov, which many of them do not. */
const MP4_BRANDS = /^(isom|iso[2-9]|mp4[12]|avc1|M4V |M4VH|M4VP|MSNV|dash|cmfc|f4v )$/;
export function sniffVideo(b: Buffer): 'mp4' | 'webm' | null {
  if (b.length < 32) return null;
  if (b.toString('latin1', 4, 8) === 'ftyp') return MP4_BRANDS.test(b.toString('latin1', 8, 12)) ? 'mp4' : null;
  // EBML header with the document type "webm" (Matroska files say "matroska").
  if (b.readUInt32BE(0) === 0x1a45dfa3 && b.subarray(0, 64).includes(Buffer.from([0x42, 0x82, 0x84, 0x77, 0x65, 0x62, 0x6d]))) return 'webm';
  return null;
}
export async function saveVideo(request: Request): Promise<{ src: string; bytes: number }> {
  const wrong = () => new ApiError(415, 'Use an MP4 or WebM clip. Phone clips that end in .mov need to be exported as MP4 first.', 'bad_type');
  let kind: 'mp4' | 'webm' | null = null, bytes = 0;
  async function* checked() {
    let head = Buffer.alloc(0);
    for await (const c of capped(request, MAX_VIDEO_BYTES, () => new ApiError(413, 'This clip is larger than 50 MB. Shorten it or export it at a lower quality.', 'too_large'))) {
      bytes += c.byteLength;
      if (kind) { yield c; continue; }
      head = Buffer.concat([head, c]);
      if (head.length < 64) continue;
      kind = sniffVideo(head);
      if (!kind) throw wrong();
      yield head;
    }
    if (!bytes) throw new ApiError(400, 'Choose a clip to upload.', 'no_file');
    if (!kind) throw wrong();
  }
  const name = await saveStream(checked(), () => `${randomBytes(16).toString('hex')}.${kind}`);
  return { src: `/uploads/${name}`, bytes };
}

/* ---------- reading ---------- */
/** Newest first. */
export async function listUploads(limit = 200): Promise<{ photos: string[]; clips: string[] }> {
  const all = await listFiles();
  const path = (f: string) => `/uploads/${f}`;
  return { photos: all.filter((f) => FILE.test(f) && !f.includes('-')).slice(0, limit).map(path), clips: all.filter((f) => VIDEO.test(f)).slice(0, limit).map(path) };
}
/** 'bytes=a-b' for a file of `size`. null = no usable range, send everything. 'bad' = outside the file. */
export function parseRange(header: string | null, size: number): { start: number; end: number } | 'bad' | null {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header?.trim() ?? '');
  if (!m || (!m[1] && !m[2])) return null;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  return start >= size || start > end || (!m[1] && Number(m[2]) === 0) ? 'bad' : { start, end };
}
/** Names are random and files never change, so they can be cached for good. */
export async function serveUpload(name: string | undefined, range: string | null): Promise<Response> {
  const headers = { 'cache-control': 'public, max-age=31536000, s-maxage=31536000, immutable', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; media-src 'self'; style-src 'unsafe-inline'" };
  const missing = () => new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
  if (name && FILE.test(name)) {
    const file = await readStored(name);
    return file ? new Response(file, { headers: { ...headers, 'content-type': 'image/webp', 'content-length': String(file.length) } }) : missing();
  }
  if (!name || !VIDEO.test(name)) return missing();
  const size = await storedSize(name);
  if (!size) return missing();
  const base = { ...headers, 'content-type': name.endsWith('.webm') ? 'video/webm' : 'video/mp4', 'accept-ranges': 'bytes' };
  const r = parseRange(range, size);
  if (r === 'bad') return new Response(null, { status: 416, headers: { ...base, 'cache-control': 'no-store', 'content-range': `bytes */${size}` } });
  const { start, end } = r ?? { start: 0, end: size - 1 };
  return new Response(await streamStored(name, start, end), { status: r ? 206 : 200, headers: { ...base, 'content-length': String(end - start + 1), ...(r ? { 'content-range': `bytes ${start}-${end}/${size}` } : {}) } });
}
