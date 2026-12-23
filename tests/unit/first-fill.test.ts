import mongoose from 'mongoose';
import { expect, test } from 'vitest';
import { useDatabase } from './helpers';
import { listActivities, listGallery, listPackages } from '@/server/catalog';
import { firstFill } from '@/server/first-fill';
import { Activity, GalleryItem } from '@/server/models';
import { galleryRows } from '../../scripts/data/gallery';

useDatabase('firstfill');
test('an empty database is filled once, even when two copies of the site start together', async () => {
  await Promise.all([firstFill(mongoose), firstFill(mongoose), firstFill(mongoose)]);
  expect([(await listActivities()).length, (await listPackages()).length, (await listGallery()).length]).toEqual([5, 3, galleryRows.length]);
  expect(await GalleryItem.countDocuments()).toBe(galleryRows.length);
});
test('content removed or changed by staff stays that way', async () => {
  await Activity.deleteOne({ slug: 'zipline' });
  await Activity.updateOne({ slug: 'camping' }, { $set: { name: 'River Camp' } });
  await firstFill(mongoose);
  expect((await listActivities()).map((a) => a.name)).toEqual(expect.arrayContaining(['River Camp']));
  expect(await Activity.exists({ slug: 'zipline' })).toBeNull();
});
test('a database that already has content is left alone', async () => {
  await mongoose.connection.dropDatabase();
  await Activity.create({ slug: 'own', name: 'Own Activity', category: 'water', status: 'published' });
  await firstFill(mongoose);
  expect((await listActivities()).map((a) => a.slug)).toEqual(['own']);
  expect(await GalleryItem.countDocuments()).toBe(0);
});
