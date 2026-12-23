import { expect, test } from 'vitest';
import type { APIRoute } from 'astro';
import { makeUser, request, staff, useDatabase } from './helpers';
import { SESSION_COOKIE, hashPassword, readSession } from '@/server/auth';
import { AuditLog, User } from '@/server/models';
import { safeNext } from '@/lib/admin-schemas';
import { POST as LOGIN } from '@/pages/api/auth/login';
import { POST as LOGOUT } from '@/pages/api/auth/logout';
import { POST as PASSWORD } from '@/pages/api/auth/password';
import * as users from '@/pages/api/admin/users/index';
import * as user from '@/pages/api/admin/users/[id]/index';
import { POST as RESET } from '@/pages/api/admin/users/[id]/password';
import * as activities from '@/pages/api/admin/activities/index';
import * as enquiries from '@/pages/api/admin/enquiries/index';
import * as exportRoute from '@/pages/api/admin/enquiries/export';
import * as audit from '@/pages/api/admin/audit';
import * as settings from '@/pages/api/admin/settings/[key]';
import * as upload from '@/pages/api/admin/upload';
import * as count from '@/pages/api/admin/new-enquiries';

useDatabase('auth');
const PW = 'correct horse battery';

test('sign in, change the password, sign out', async () => {
  const me = await makeUser('manager', 'boss@example.com', await hashPassword(PW));
  expect((await request(LOGIN, { body: { email: 'boss@example.com', password: 'wrong' } })).status).toBe(401);
  expect((await request(LOGIN, { body: { email: 'nobody@example.com', password: PW } })).data.error.message).toBe('That email and password do not match.');
  const here = await request(LOGIN, { body: { email: 'BOSS@example.com ', password: PW } }), there = await request(LOGIN, { body: { email: 'boss@example.com', password: PW } });
  expect(here.status).toBe(200);
  expect(JSON.stringify(here.data)).not.toMatch(/hash|token/i);
  const token = here.cookies.get(SESSION_COOKIE);
  expect(await readSession(token)).toMatchObject({ email: 'boss@example.com', role: 'manager' });

  const change = (body: object, cookies = here.cookies) => request(PASSWORD, { user: me, body, cookies });
  expect((await change({ current: 'wrong', next: 'a new long password' })).data.error.fields).toHaveProperty('current');
  expect((await change({ current: PW, next: 'short' })).status).toBe(422);
  expect((await change({ current: PW, next: PW })).status).toBe(422);
  expect((await change({ current: PW, next: 'a new long password' })).status).toBe(200);
  expect(await readSession(token)).toBeNull();
  expect(await readSession(there.cookies.get(SESSION_COOKIE))).toBeNull();
  const fresh = here.cookies.get(SESSION_COOKIE);
  expect(await readSession(fresh)).not.toBeNull();
  await request(LOGOUT, { cookies: here.cookies });
  expect(await readSession(fresh)).toBeNull();
});
test('an inactive account cannot sign in, and guessing is limited per account', async () => {
  await makeUser('editor', 'gone@example.com', await hashPassword(PW));
  await User.updateOne({ email: 'gone@example.com' }, { active: false });
  expect((await request(LOGIN, { body: { email: 'gone@example.com', password: PW } })).status).toBe(401);
  const codes = [];
  for (let i = 0; i < 11; i++) codes.push((await request(LOGIN, { body: { email: 'target@example.com', password: `guess ${i}` } })).status);
  expect(codes.at(-1)).toBe(429);
});
test('each role reaches only its own routes', async () => {
  const routes: [string, APIRoute, Record<string, string>?][] = [['content', activities.GET], ['upload', upload.GET], ['home', settings.GET, { key: 'home' }], ['enquiries', enquiries.GET], ['export', exportRoute.GET], ['badge', count.GET], ['business', settings.GET, { key: 'business' }], ['users', users.GET], ['audit', audit.GET]];
  const allowed = async (u: ReturnType<typeof staff> | null) => { const out: string[] = []; for (const [name, route, params] of routes) { const { status } = await request(route, { method: 'GET', user: u, params }); if (status === 200) out.push(name); else expect(status).toBe(u ? 403 : 401); } return out; };
  expect(await allowed(null)).toEqual([]);
  expect(await allowed(staff('editor'))).toEqual(['content', 'upload', 'home']);
  expect(await allowed(staff('manager'))).toEqual(['content', 'upload', 'home', 'enquiries', 'export', 'badge']);
  expect(await allowed(staff('admin'))).toHaveLength(routes.length);
});
test('staff accounts: create, reset, protect the last admin', async () => {
  const boss = await makeUser('admin', 'root@example.com');
  const made = await request(users.POST, { user: boss, body: { name: 'New Editor', email: 'new@example.com', role: 'editor' } });
  expect(made.data.password).toMatch(/^(\w{4}-){3}\w{4}$/);
  expect(JSON.stringify(made.data.user)).not.toContain('passwordHash');
  const signed = await request(LOGIN, { body: { email: 'new@example.com', password: made.data.password } });
  expect(signed.status).toBe(200);
  expect((await request(users.POST, { user: boss, body: { name: 'Again', email: 'new@example.com', role: 'admin' } })).status).toBe(409);
  const at = (id: string) => ({ user: boss, params: { id }, method: 'PATCH' });
  expect((await request(user.PATCH, { ...at(boss.id), body: { role: 'editor' } })).data.error.code).toBe('self');
  expect((await request(user.PATCH, { ...at(made.data.user.id), body: { active: false } })).data.active).toBe(false);
  expect(await readSession(signed.cookies.get(SESSION_COOKIE))).toBeNull();
  expect((await request(RESET, { user: boss, params: { id: made.data.user.id } })).data.password).toBeTruthy();
  expect(JSON.stringify(await AuditLog.find().lean())).not.toContain(made.data.password);
  // Someone removed while their page was still open.
  await User.updateOne({ email: 'root@example.com' }, { role: 'editor' });
  expect((await request(users.POST, { user: boss, body: { name: 'Late', email: 'late@example.com', role: 'admin' } })).status).toBe(403);
});
test('the sign-in target stays inside the admin', () => {
  expect(safeNext('/admin/enquiries?status=new')).toBe('/admin/enquiries?status=new');
  for (const bad of [null, '', '//evil.example', 'https://evil.example', '/admin//evil', '/admin/../x', '/admin/login', '/book', '/administrator', '/admin\\evil']) expect(safeNext(bad)).toMatch(/^\/admin(\/\/evil)?$/);
});
