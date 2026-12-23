import type { APIContext } from 'astro';
import { z } from 'zod';
import { can } from '@/server/auth';
import { api, ApiError, audit } from '@/server/http';
import { version } from '@/server/admin/content-schemas';
import { SETTING_PERMISSION, isSettingKey, readForEdit, saveVersioned, type SettingKey } from '@/server/admin/content-settings';

function allowedKey(ctx: APIContext): SettingKey {
  const key = ctx.params.key;
  if (!isSettingKey(key)) throw new ApiError(404, 'Not found.', 'not_found');
  if (!can(ctx.locals.user, SETTING_PERMISSION[key])) throw new ApiError(403, 'Your account does not have access to this.', 'forbidden');
  return key;
}
export const GET = api({ auth: 'admin.view' }, async ({ ctx }) => readForEdit(allowedKey(ctx)));
export const PUT = api({ auth: 'admin.view', body: z.strictObject({ value: z.unknown(), version: version.nullable() }) }, async ({ ctx, body }) => {
  const key = allowedKey(ctx);
  const before = await readForEdit(key);
  const saved = await saveVersioned(key, body.value, body.version);
  await audit(ctx, 'settings.update', 'setting', key, key === 'business' ? { before: before.value, after: saved.value } : undefined);
  return saved;
});
