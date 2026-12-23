import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { APIContext, APIRoute } from 'astro';
import mongoose from 'mongoose';
import { afterAll, beforeAll } from 'vitest';
import type { SessionUser } from '@/server/auth';
import { connect } from '@/server/db';
import { Activity, Package, User } from '@/server/models';
import { flushNotifications } from '@/server/notifications';
import type { Role } from '@/lib/constants';

/** One throwaway database and upload folder per test file. */
export function useDatabase(file: string) {
  const uploads = mkdtempSync(join(tmpdir(), `mla-${file}-`));
  Object.assign(process.env, {
    MONGODB_URI: `${process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27028'}/maalaxmi_unit_${file}`, SESSION_SECRET: 'unit-test-session-secret-of-40-characters', SITE_URL: 'http://localhost:4324',
    SMTP_HOST: '', MAIL_FROM: '', NOTIFY_EMAIL: '', TRUST_PROXY: '1', UPLOAD_DIR: uploads, NODE_ENV: 'test',
  });
  beforeAll(async () => {
    await connect();
    await mongoose.connection.dropDatabase();
    await Promise.all(Object.values(mongoose.models).map((m) => m.createIndexes()));
  });
  afterAll(async () => { await flushNotifications(); await mongoose.connection.dropDatabase(); await mongoose.disconnect(); rmSync(uploads, { recursive: true, force: true }); });
  return { uploads };
}
export const dateIn = (days: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(Date.now() + days * 864e5));
export const staff = (role: Role): SessionUser => ({ id: new mongoose.Types.ObjectId().toString(), name: `Unit ${role}`, email: `${role}@example.com`, phone: '', role });
/** An account that really exists, for the routes that look the acting person up. */
export async function makeUser(role: Role, email: string, passwordHash = 'x'): Promise<SessionUser> { const u = await User.create({ name: 'Unit Person', email, role, passwordHash }); return { id: String(u._id), name: u.name, email, phone: '', role }; }
export const makeActivity = (o: object = {}) => Activity.create({ slug: 'river-rafting', name: 'River Rafting', category: 'water', status: 'published', ...o });
export const makePackage = (o: object = {}) => Package.create({ slug: 'raft-and-camp', name: 'Raft + Camp', activities: ['river-rafting'], status: 'published', ...o });

type Options = { method?: string; url?: string; body?: unknown; raw?: Buffer; type?: string; user?: SessionUser | null; params?: Record<string, string>; ip?: string; cookies?: Map<string, string>; headers?: Record<string, string> };
/** Calls an API route the way Astro would. */
export async function request(route: APIRoute, o: Options = {}) {
  const cookies = o.cookies ?? new Map<string, string>(), url = new URL(o.url ?? '/api/x', 'http://localhost:4324'), method = o.method ?? 'POST';
  const body = o.raw ? new Uint8Array(o.raw) : o.body === undefined ? undefined : JSON.stringify(o.body);
  const ctx = {
    request: new Request(url, { method, headers: { 'x-forwarded-for': o.ip ?? randomUUID(), ...(o.type ? { 'content-type': o.type } : {}), ...o.headers }, body }), url, params: o.params ?? {}, locals: { user: o.user ?? null },
    cookies: { get: (k: string) => (cookies.has(k) ? { value: cookies.get(k) } : undefined), set: (k: string, v: string) => cookies.set(k, v), delete: (k: string) => cookies.delete(k) },
  } as unknown as APIContext;
  const res = await route(ctx) as Response;
  const json = res.headers.get('content-type')?.includes('json');
  return { status: res.status, headers: res.headers, data: json ? await res.json() : undefined, bytes: json ? undefined : Buffer.from(await res.arrayBuffer()), cookies };
}
