/** The site without a database, the switch to one, and the seed. */
import { spawnSync } from 'node:child_process';
import { afterEach, expect, test, vi } from 'vitest';
import { dateIn, request, staff, useDatabase } from './helpers';
import { getActivity, listActivities, listGallery, listPackages, listReviews } from '@/server/catalog';
import { Activity, Enquiry, Setting } from '@/server/models';
import { getSetting } from '@/server/settings';
import { POST } from '@/pages/api/enquiries';
import { POST as LOGIN } from '@/pages/api/auth/login';
import { GET } from '@/pages/api/admin/stats';

useDatabase('files');
afterEach(() => { vi.unstubAllEnvs(); });
const seed = (...args: string[]) => { const r = spawnSync('npx', ['tsx', 'scripts/seed.ts', ...args], { env: process.env, encoding: 'utf8' }); expect(r.status, r.stderr).toBe(0); };
const clean = (v: unknown) => JSON.parse(JSON.stringify(v, (k, x: unknown) => (k === 'updatedAt' ? undefined : x))) as unknown;
const everything = async () => clean({ activities: await listActivities(), packages: await listPackages(), gallery: await listGallery(), reviews: await listReviews(), business: await getSetting('business'), home: await getSetting('home'), faqs: await getSetting('faqs'), seo: await getSetting('seo') });

test('a seeded database shows what the site shows without one, and seeding again keeps edits', async () => {
  seed();
  const full = await everything();
  await Activity.updateOne({ slug: 'zipline' }, { $set: { tagline: 'Edited in the admin' } });
  await Setting.updateOne({ key: 'business' }, { $set: { 'value.email': 'desk@example.com' } });
  await Activity.deleteOne({ slug: 'camping' });
  seed();
  expect((await getActivity('zipline'))!.tagline).toBe('Edited in the admin');
  expect((await getSetting('business')).email).toBe('desk@example.com');
  expect(await getActivity('camping')).not.toBeNull();
  seed('--reset');
  expect(await everything()).toEqual(full);
  vi.stubEnv('MONGODB_URI', '');
  expect(await everything()).toEqual(full);
  // Drafts stay off the site either way.
  expect(await getActivity('kayaking')).toBeNull();
});
test('without a database every API answers "offline" instead of failing', async () => {
  vi.stubEnv('MONGODB_URI', '');
  const body = { kind: 'activity', name: 'Asha Rawat', phone: '9876543210', activity: 'river-rafting', preferredDate: dateIn(5), participants: 2 };
  for (const r of [await request(POST, { body }), await request(LOGIN, { body: { email: 'a@b.co', password: 'x' } }), await request(GET, { method: 'GET', user: staff('admin') })]) expect([r.status, r.data.error.code]).toEqual([503, 'offline']);
  vi.unstubAllEnvs();
  expect(await Enquiry.countDocuments()).toBe(0);
});
test('create-admin has no default password and prints a random one once', async () => {
  const run = (extra: Record<string, string>) => spawnSync('npx', ['tsx', 'scripts/create-admin.ts'], { env: { ...process.env, ADMIN_EMAIL: '', ADMIN_PASSWORD: '', ...extra }, encoding: 'utf8', input: '' });
  expect(run({}).status).toBe(1);
  expect(run({ ADMIN_EMAIL: 'first@example.com', ADMIN_PASSWORD: 'short' }).status).toBe(1);
  const made = run({ ADMIN_EMAIL: 'first@example.com' }), password = /^Password: (\S{20})$/m.exec(made.stdout)?.[1];
  expect(password, made.stdout + made.stderr).toBeTruthy();
  expect((await request(LOGIN, { body: { email: 'first@example.com', password } })).status).toBe(200);
});
