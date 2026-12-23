/**
 * Finished uploads are served from /uploads/<name>. They live in UPLOAD_DIR (put it on a disk that survives a deploy),
 * or in MongoDB (GridFS, bucket "uploads", id = file name) where there is no such disk: see env.filesInDb.
 */
import { randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, open, readdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import mongoose from 'mongoose';
import { connect } from './db';
import { env } from './env';

const dir = () => resolve(env.uploadDir);
type Doc = { _id: string; filename: string; length: number; uploadDate: Date };
async function bucket() {
  const m = await connect();
  const b = new mongoose.mongo.GridFSBucket(m.connection.db as unknown as ConstructorParameters<typeof mongoose.mongo.GridFSBucket>[0], { bucketName: 'uploads' });
  // GridFS ids are ObjectIds by type only. The random file name as id makes every name unique without another index.
  return { b, id: (name: string) => name as unknown as mongoose.mongo.ObjectId, files: m.connection.collection<Doc>('uploads.files') };
}
async function putInDb(name: string, data: Buffer): Promise<void> {
  const { b, id } = await bucket();
  await pipeline(Readable.from([data]), b.openUploadStreamWithId(id(name), name));
}

/** Saves all files or none. */
export async function saveFiles(files: { name: string; data: Buffer }[]): Promise<void> {
  if (env.filesInDb) {
    try { await Promise.all(files.map((f) => putInDb(f.name, f.data))); }
    catch (e) { const { b, id } = await bucket(); await Promise.all(files.map((f) => b.delete(id(f.name)).catch(() => undefined))); throw e; }
    return;
  }
  await mkdir(dir(), { recursive: true });
  const paths = files.map((f) => join(dir(), f.name));
  try { await Promise.all(files.map((f, i) => writeFile(paths[i]!, f.data, { flag: 'wx' }))); }
  catch (e) { await Promise.all(paths.map((p) => unlink(p).catch(() => undefined))); throw e; }
}
/** Writes a large upload to disk piece by piece. It gets its public name only after `chunks` ends without an error. */
export async function saveStream(chunks: AsyncIterable<Uint8Array>, name: () => string): Promise<string> {
  if (env.filesInDb) {
    // Small enough to hold: the host refuses bodies over 4.5 MB.
    const all: Uint8Array[] = [];
    for await (const c of chunks) all.push(c);
    const final = name();
    await putInDb(final, Buffer.concat(all));
    return final;
  }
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
  if (env.filesInDb) return (await (await bucket()).files.find({}, { projection: { _id: 1 } }).sort({ uploadDate: -1 }).toArray()).map((f) => f._id);
  const names = await readdir(dir()).catch(() => [] as string[]);
  const dated = await Promise.all(names.map(async (name) => ({ name, t: (await stat(join(dir(), name)).catch(() => null))?.mtimeMs ?? 0 })));
  return dated.sort((a, b) => b.t - a.t).map((x) => x.name);
}
/** For all three: the caller must have checked the name, because it becomes part of a path. */
export async function readStored(name: string): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!env.filesInDb) return readFile(join(dir(), name)).then((b) => new Uint8Array(b), () => null);
  if (!(await storedSize(name))) return null;
  const { b, id } = await bucket(), parts: Buffer[] = [];
  for await (const c of b.openDownloadStream(id(name))) parts.push(c as Buffer);
  return new Uint8Array(Buffer.concat(parts));
}
export async function storedSize(name: string): Promise<number | null> {
  if (env.filesInDb) return env.hasDb ? ((await (await bucket()).files.findOne({ _id: name }))?.length ?? null) : null;
  return stat(join(dir(), name)).then((s) => (s.isFile() ? s.size : null), () => null);
}
export async function streamStored(name: string, start: number, end: number): Promise<ReadableStream> {
  if (!env.filesInDb) return Readable.toWeb(createReadStream(join(dir(), name), { start, end })) as ReadableStream;
  const { b, id } = await bucket();
  // GridFS counts `end` as the first byte that is not sent.
  return Readable.toWeb(b.openDownloadStream(id(name), { start, end: end + 1 })) as ReadableStream;
}
