/**
 * Setting MONGODB_URI is the only step needed to move the site onto a database. The first time it connects to an empty one,
 * the site's own content (scripts/data) is copied in. A database that already has content is never touched.
 */
import type mongoose from 'mongoose';
import type { Model } from 'mongoose';
import { activityRows } from '../../scripts/data/activities';
import { galleryRows } from '../../scripts/data/gallery';
import { packageRows } from '../../scripts/data/packages';
import { settingDefaults, settingSchemas } from '@/lib/settings';
import { Activity, GalleryItem, Package, Setting } from './models';

type Mark = { _id: string; done: boolean; at: Date };
const LEASE = 30_000;

export async function firstFill(m: typeof mongoose): Promise<void> {
  const marks = m.connection.collection<Mark>('setup');
  const until = Date.now() + 15_000;
  // Several copies of the site can start together: one fills, the others wait for it.
  for (;;) {
    const now = await marks.findOne({ _id: 'content' });
    if (now?.done) return;
    const claim = now ? { _id: 'content', done: false, at: { $lt: new Date(Date.now() - LEASE) } } : { _id: 'content', at: new Date(0) };
    const mine = await marks.updateOne(claim, { $set: { done: false, at: new Date() } }, { upsert: !now }).then((r) => r.modifiedCount + r.upsertedCount > 0, (e: { code?: number }) => { if (e.code === 11000) return false; throw e; });
    if (mine) break;
    if (Date.now() > until) throw new Error('The database is still being filled');
    await new Promise((r) => setTimeout(r, 150));
  }
  const used = await Promise.all([Activity, Package, GalleryItem, Setting].map((M) => (M as unknown as Model<unknown>).exists({})));
  if (used.every((x) => !x)) {
    const put = (M: unknown, filter: object, doc: object) => (M as Model<Record<string, unknown>>).updateOne(filter, { $setOnInsert: doc }, { upsert: true, runValidators: true, setDefaultsOnInsert: true });
    await Promise.all([
      ...activityRows.map((a) => put(Activity, { slug: a.slug }, a)),
      ...packageRows.map((p) => put(Package, { slug: p.slug }, p)),
      ...galleryRows.map((g) => put(GalleryItem, { 'image.src': g.image.src }, g)),
      ...Object.entries(settingDefaults).map(([key, value]) => put(Setting, { key }, { key, value: settingSchemas[key as keyof typeof settingSchemas].parse(value) })),
    ]);
    console.log('[setup] empty database filled with the site content');
  }
  await marks.updateOne({ _id: 'content' }, { $set: { done: true } });
}
