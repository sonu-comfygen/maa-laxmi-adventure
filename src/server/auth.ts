import { createHash, randomBytes, scrypt as _scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { AstroCookies } from 'astro';
import { connect } from './db';
import { env } from './env';
import { Session, User } from './models';
import type { Role } from '@/lib/constants';

const scrypt = promisify(_scrypt) as (p: string, s: Buffer, l: number, o: object) => Promise<Buffer>;
const PARAMS = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export const SESSION_COOKIE = 'mla_session';
const SESSION_DAYS = 1;

export type SessionUser = { id: string; name: string; email: string; phone: string; role: Role };
export const sha256 = (s: string): string => createHash('sha256').update(s).digest('hex');
export const randomToken = (): string => randomBytes(32).toString('base64url');

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('base64')}$${(await scrypt(password.normalize('NFKC'), salt, 64, PARAMS)).toString('base64')}`;
}
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [, salt, hash] = stored.split('$');
  if (!salt || !hash) return false;
  const want = Buffer.from(hash, 'base64');
  const got = await scrypt(password.normalize('NFKC'), Buffer.from(salt, 'base64'), want.length, PARAMS);
  return timingSafeEqual(want, got);
}

/** Staff permissions. editor: content. manager: + operations. admin: everything. */
export const PERMISSIONS = {
  'admin.view': ['editor', 'manager', 'admin'], 'content.write': ['editor', 'manager', 'admin'],
  'enquiries.write': ['manager', 'admin'], 'settings.write': ['admin'], 'users.write': ['admin'],
} as const satisfies Record<string, readonly Role[]>;
export type Permission = keyof typeof PERMISSIONS;
export const can = (u: SessionUser | null | undefined, p: Permission): boolean => Boolean(u && (PERMISSIONS[p] as readonly Role[]).includes(u.role));
export const isStaff = (u: SessionUser | null | undefined): boolean => Boolean(u);

export async function createSession(cookies: AstroCookies, user: { _id: unknown; role: Role }, userAgent = ''): Promise<void> {
  await connect();
  const token = randomToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  await Session.create({ tokenHash: sha256(token), user: user._id as never, expiresAt: expires, userAgent: userAgent.slice(0, 200) });
  cookies.set(SESSION_COOKIE, token, { path: '/', httpOnly: true, sameSite: 'lax', secure: env.siteUrl.startsWith('https://'), expires });
}
export async function readSession(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  await connect();
  const s = await Session.findOne({ tokenHash: sha256(token), expiresAt: { $gt: new Date() } }).lean();
  if (!s) return null;
  const u = await User.findOne({ _id: s.user, active: true }).lean();
  return u ? { id: String(u._id), name: u.name, email: u.email, phone: u.phone ?? '', role: u.role } : null;
}
export async function destroySession(cookies: AstroCookies): Promise<void> {
  const token = cookies.get(SESSION_COOKIE)?.value;
  if (token) { await connect(); await Session.deleteOne({ tokenHash: sha256(token) }); }
  cookies.delete(SESSION_COOKIE, { path: '/' });
}
/** Call after a password change, role change or deactivation. */
export async function destroyAllSessions(userId: string): Promise<void> { await connect(); await Session.deleteMany({ user: userId }); }
