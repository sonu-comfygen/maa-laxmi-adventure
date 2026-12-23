/** Finished uploads live in UPLOAD_DIR and are served from /uploads/<name>. Put that folder on a disk that survives a deploy. */
import { randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, open, readdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { env } from './env';

const dir = () => resolve(env.uploadDir);

/** Saves all files or none. */
export async function saveFiles(files: { name: string; data: Buffer }[]): Promise<void> {
  await mkdir(dir(), { recursive: true });
  const paths = files.map((f) => join(dir(), f.name));
  try { await Promise.all(files.map((f, i) => writeFile(paths[i]!, f.data, { flag: 'wx' }))); }
  catch (e) { await Promise.all(paths.map((p) => unlink(p).catch(() => undefined))); throw e; }
}
/** Writes a large upload to disk piece by piece. It gets its public name only after `chunks` ends without an error. */
export async function saveStream(chunks: AsyncIterable<Uint8Array>, name: () => string): Promise<string> {
  await mkdir(dir(), { recursive: true });
  const part = join(dir(), `.${randomBytes(12).toString('hex')}.part`);
  const file = await open(part, 'wx');
  try {
    // writeFile on a handle continues from where the last one stopped.
    for await (const c of chunks) await file.writeFile(c);
    await file.close();
    const final = name();
    await rename(part, join(dir(), final));
    return final;
  } catch (e) { await file.close().catch(() => undefined); await unlink(part).catch(() => undefined); throw e; }
}
/** File names, newest first. */
export async function listFiles(): Promise<string[]> {
  const names = await readdir(dir()).catch(() => [] as string[]);
  const dated = await Promise.all(names.map(async (name) => ({ name, t: (await stat(join(dir(), name)).catch(() => null))?.mtimeMs ?? 0 })));
  return dated.sort((a, b) => b.t - a.t).map((x) => x.name);
}
/** For all three: the caller must have checked the name, because it becomes part of a path. */
export const readStored = (name: string): Promise<Uint8Array<ArrayBuffer> | null> => readFile(join(dir(), name)).then((b) => new Uint8Array(b), () => null);
export const storedSize = (name: string): Promise<number | null> => stat(join(dir(), name)).then((s) => (s.isFile() ? s.size : null), () => null);
export const streamStored = (name: string, start: number, end: number): ReadableStream => Readable.toWeb(createReadStream(join(dir(), name), { start, end })) as ReadableStream;
