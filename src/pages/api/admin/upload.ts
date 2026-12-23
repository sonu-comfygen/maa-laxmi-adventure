import { api, audit } from '@/server/http';
import { isVideoRequest, listUploads, readUpload, saveUpload, saveVideo } from '@/server/uploads';
import { allPhotos, img } from '../../../../scripts/data/images';

/** Photos and clips to choose from: uploads first, then the photos the site came with. */
export const GET = api({ auth: 'content.write' }, async () => {
  const { photos, clips } = await listUploads();
  return { photos: [...photos.map((src) => ({ src, alt: '' })), ...Object.keys(allPhotos).map((k) => img(k))], clips };
});
/** The file itself is the request body, with its own content type. */
export const POST = api({ auth: 'content.write', limit: { name: 'admin-upload', max: 200, windowSec: 600 } }, async ({ ctx }) => {
  if (isVideoRequest(ctx.request)) {
    const saved = await saveVideo(ctx.request);
    await audit(ctx, 'upload.create', 'upload', saved.src, { bytes: saved.bytes });
    return saved;
  }
  const saved = await saveUpload(await readUpload(ctx.request));
  await audit(ctx, 'upload.create', 'upload', saved.src, { width: saved.width, height: saved.height });
  return saved;
});
