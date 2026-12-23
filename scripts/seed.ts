/**
 * Fills the database from scripts/data. Safe to run again: rows that exist are left alone, so admin edits survive.
 *   npm run seed               add what is missing
 *   npm run seed -- --reset    overwrite activities, packages, gallery photos and page texts with the data files
 * Enquiries, users and reviews are never touched. Reviews are never seeded: only real ones belong on the site.
 */
import mongoose, { type Model } from 'mongoose';
import { connect } from '@/server/db';
import { Activity, GalleryItem, Package, Setting } from '@/server/models';
import { settingDefaults, settingSchemas } from '@/lib/settings';
import { activityRows } from './data/activities';
import { galleryRows } from './data/gallery';
import { packageRows } from './data/packages';

const reset = process.argv.includes('--reset');
const counts: Record<string, { added: number; reset: number; kept: number }> = {};

async function put(label: string, model: unknown, filter: Record<string, unknown>, doc: object): Promise<void> {
  const c = (counts[label] ??= { added: 0, reset: 0, kept: 0 });
  // $setOnInsert keeps this atomic: an existing row is never touched without --reset.
  const r = await (model as Model<Record<string, unknown>>).updateOne(filter, reset ? { $set: doc } : { $setOnInsert: doc }, { upsert: true, runValidators: true, setDefaultsOnInsert: true });
  if (r.upsertedCount) c.added++; else if (reset) c.reset++; else c.kept++;
}
async function main(): Promise<void> {
  await connect();
  for (const a of activityRows) await put('activities', Activity, { slug: a.slug }, a);
  for (const p of packageRows) await put('packages', Package, { slug: p.slug }, p);
  for (const g of galleryRows) await put('gallery', GalleryItem, { 'image.src': g.image.src }, g);
  for (const [key, value] of Object.entries(settingDefaults)) await put('settings', Setting, { key }, { key, value: settingSchemas[key as keyof typeof settingSchemas].parse(value) });
  console.table(counts);
  if (!reset) console.log('Existing rows were kept.');
}
main()
  .catch((e: unknown) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
