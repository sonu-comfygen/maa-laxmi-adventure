import { beforeEach, expect, test } from 'vitest';
import { makeActivity, makePackage, request, staff, useDatabase } from './helpers';
import { listActivities, listGallery, listPackages, listReviews } from '@/server/catalog';
import { findRedirect } from '@/server/admin/content';
import { Activity, AuditLog, GalleryItem, Package, Review, Setting } from '@/server/models';
import { getSetting } from '@/server/settings';
import { settingDefaults } from '@/lib/settings';
import * as list from '@/pages/api/admin/activities/index';
import * as item from '@/pages/api/admin/activities/[id]/index';
import { POST as DUPLICATE } from '@/pages/api/admin/activities/[id]/duplicate';
import * as packs from '@/pages/api/admin/packages/index';
import * as reviews from '@/pages/api/admin/reviews/index';
import * as gallery from '@/pages/api/admin/gallery/index';
import * as settings from '@/pages/api/admin/settings/[key]';

useDatabase('content');
beforeEach(async () => { await Promise.all([Activity, Package, Review, GalleryItem, Setting].map((M) => (M as typeof Activity).deleteMany({}))); });
const user = staff('editor');
const photo = { src: '/images/rafting.webp', alt: 'A raft in white water', position: '40% 60%' };
const patch = (id: unknown, body: object) => request(item.PATCH, { method: 'PATCH', user, params: { id: String(id) }, body });

test('create, complete, publish, edit every field, delete', async () => {
  expect((await request(list.POST, { user, body: { name: 'Zipline', slug: 'zipline' } })).data.error.fields).toEqual({ category: 'Choose a category' });
  const made = (await request(list.POST, { user, body: { name: 'Zipline', slug: 'zipline', category: 'air' } })).data;
  expect(made.status).toBe('draft');
  expect((await request(list.POST, { user, body: { name: 'Other', slug: 'zipline', category: 'air' } })).data.error.fields).toHaveProperty('slug');
  const early = await patch(made.id, { status: 'published', version: made.updatedAt });
  expect([early.status, Object.keys(early.data.error.fields).sort()]).toEqual([422, ['description', 'hero', 'summary']]);
  const all = {
    layout: 'cable', tagline: 'Fly', summary: 'Short', description: 'Long', highlights: ['One'], facts: [{ label: 'River', value: 'Ganga' }], options: [{ name: 'Solo', detail: 'Alone', meta: 'Once', pricePaise: 150000 }], requirements: ['Closed shoes'],
    location: 'Shivpuri', duration: '1 hour', season: 'All year', pricePaise: 99900, priceNote: 'Per ride', hero: photo, images: [photo], videoUrl: `/uploads/${'a'.repeat(32)}.mp4`, faqs: [{ q: 'Why?', a: 'Fun' }], featured: true, order: 3, seo: { title: 'Zip', description: '', ogImage: '', noindex: true },
  };
  const live = await patch(made.id, { ...all, status: 'published', version: made.updatedAt });
  expect(live.status, JSON.stringify(live.data)).toBe(200);
  expect(live.data).toMatchObject(all);
  expect(await listActivities()).toMatchObject([{ slug: 'zipline', pricePaise: 99900, videoUrl: all.videoUrl, hero: photo }]);
  expect((await request(item.DELETE, { method: 'DELETE', user, params: { id: made.id } })).status).toBe(200);
  expect(await Activity.countDocuments()).toBe(0);
  expect((await AuditLog.find({ entityId: made.id }).sort({ _id: 1 }).lean()).map((a) => a.action)).toEqual(['activity.create', 'activity.update', 'activity.delete']);
});
test('of two people editing the same version only the first is saved', async () => {
  const a = await makeActivity(), version = a.updatedAt.toISOString();
  const both = await Promise.all([patch(a._id, { tagline: 'First', version }), patch(a._id, { tagline: 'Second', version })]);
  expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
  expect((await patch(a._id, { tagline: 'Third', version })).data.error.code).toBe('conflict');
});
test('unknown fields, outside photos and script links are refused', async () => {
  const a = await makeActivity(), version = a.updatedAt.toISOString();
  for (const bad of [{ createdAt: 'x' }, { hero: { src: 'https://x.example/a.webp', alt: 'x' } }, { hero: { ...photo, position: '1;background:url(x)' } }, { videoUrl: 'javascript:alert(1)' }, { pricePaise: -1 }, { layout: 'grid' }]) expect((await patch(a._id, { ...bad, version })).status, JSON.stringify(bad)).toBe(422);
});
test('a new address keeps packages, reviews and old links together', async () => {
  const a = await makeActivity(); await makePackage(); await Review.create({ name: 'A', rating: 5, text: 'Good day out', source: 'Google', activity: 'river-rafting', status: 'published' });
  const version = a.updatedAt.toISOString();
  expect((await patch(a._id, { slug: 'rafting', version })).data.error.code).toBe('confirm_slug');
  expect((await patch(a._id, { slug: 'rafting', version, confirmSlugChange: true })).status).toBe(200);
  expect((await listPackages())[0]!.activities).toEqual([{ slug: 'rafting', name: 'River Rafting' }]);
  expect(await listReviews({ activity: 'rafting' })).toHaveLength(1);
  expect(await findRedirect('/activities/river-rafting')).toBe('/activities/rafting');
  expect(await findRedirect('/activities/never-was')).toBeNull();
});
test('an unpublished activity drops out of its packages and comes back; a deleted one is taken out', async () => {
  const a = await makeActivity(); await makePackage();
  const off = await patch(a._id, { status: 'archived', version: a.updatedAt.toISOString() });
  expect((await listPackages())[0]!.activities).toEqual([]);
  expect((await Package.findOne().lean())!.activities).toEqual(['river-rafting']);
  expect(off.data.status).toBe('archived');
  await request(item.DELETE, { method: 'DELETE', user, params: { id: String(a._id) } });
  expect((await Package.findOne().lean())!.activities).toEqual([]);
  expect((await request(packs.POST, { user, body: { name: 'Bad', slug: 'bad', activities: ['gone'] } })).data.error.fields).toHaveProperty('activities');
});
test('a duplicate is a draft with its own address', async () => {
  const a = await makeActivity({ featured: true });
  await request(DUPLICATE, { user, params: { id: String(a._id) } });
  await request(DUPLICATE, { user, params: { id: String(a._id) } });
  expect((await Activity.find({ status: 'draft' }).sort({ slug: 1 }).lean()).map((x) => [x.slug, x.featured])).toEqual([['river-rafting-copy', false], ['river-rafting-copy-2', false]]);
});
test('a review needs a source and a confirmation that it is genuine', async () => {
  const body = { name: 'Asha', rating: 5, text: 'We had a lovely morning.', source: 'Google', status: 'published' };
  expect((await request(reviews.POST, { user, body })).data.error.fields).toHaveProperty('confirmGenuine');
  expect((await request(reviews.POST, { user, body: { ...body, source: '', confirmGenuine: true } })).data.error.fields).toHaveProperty('source');
  expect((await request(reviews.POST, { user, body: { ...body, confirmGenuine: true } })).status).toBe(201);
  expect(await listReviews()).toMatchObject([{ name: 'Asha', source: 'Google' }]);
});
test('gallery order and clips', async () => {
  const add = async (alt: string, videoUrl = '') => (await request(gallery.POST, { user, body: { image: { ...photo, alt }, videoUrl, category: 'rafting', order: 5 } })).data.id as string;
  const [a, b] = [await add('First'), await add('Second', `/uploads/${'b'.repeat(32)}.webm`)];
  expect((await request(gallery.PUT, { method: 'PUT', user, body: { ids: [b, a] } })).status).toBe(200);
  expect((await listGallery()).map((g) => [g.alt, g.videoUrl])).toEqual([['Second', `/uploads/${'b'.repeat(32)}.webm`], ['First', '']]);
});
test('settings are checked, versioned and limited by role', async () => {
  const put = (key: string, body: object, u = user) => request(settings.PUT, { method: 'PUT', user: u, params: { key }, body });
  const home = structuredClone(settingDefaults.home); home.hero.line1 = 'Hello.'; home.sections.reviews = false;
  const saved = await put('home', { value: home, version: null });
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
  expect(await getSetting('home')).toEqual(home);
  expect((await put('home', { value: home, version: null })).data.error.code).toBe('conflict');
  expect((await put('home', { value: { ...home, hero: { ...home.hero, image: 'https://x.example/a.jpg' } }, version: saved.data.version })).data.error.fields).toHaveProperty(['hero.image']);
  expect((await put('home', { value: { ...home, hero: { ...home.hero, storyVideoUrl: '/etc/passwd' } }, version: saved.data.version })).data.error.fields).toHaveProperty(['hero.storyVideoUrl']);
  expect((await put('business', { value: settingDefaults.business, version: null })).status).toBe(403);
  expect((await put('redirects', { value: {}, version: null }, staff('admin'))).status).toBe(404);
  expect((await put('business', { value: { ...settingDefaults.business, whatsapp: '+91 98' }, version: null }, staff('admin'))).data.error.fields).toHaveProperty('whatsapp');
  expect((await put('business', { value: { ...settingDefaults.business, googleRating: { value: 4.6, asOf: 'January 2027' } }, version: null }, staff('admin'))).status).toBe(200);
  expect((await getSetting('business')).googleRating.value).toBe(4.6);
});
