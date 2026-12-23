import { z } from 'zod';
import { collectionRoutes } from '@/server/admin/content';
import { objectId } from '@/server/admin/content-schemas';
import { api, audit } from '@/server/http';
import { connect } from '@/server/db';
import { GalleryItem } from '@/server/models';

export const { GET, POST } = collectionRoutes('gallery', 200);

/** Saves a new order for the ids given, first to last. */
export const PUT = api({ auth: 'content.write', body: z.strictObject({ ids: z.array(objectId).min(1).max(500) }) }, async ({ ctx, body }) => {
  await connect();
  await GalleryItem.bulkWrite(body.ids.map((id, i) => ({ updateOne: { filter: { _id: id }, update: { $set: { order: (i + 1) * 10 } } } })) as never, { timestamps: false }); // moving a photo is not an edit, so open edits stay valid
  await audit(ctx, 'gallery.reorder', 'gallery', '', { count: body.ids.length });
  return { ok: true };
});
