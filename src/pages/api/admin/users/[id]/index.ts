import { z } from 'zod';
import { phone } from '@/lib/api-types';
import { ROLES } from '@/lib/constants';
import { api, audit } from '@/server/http';
import { idOf } from '@/server/admin/content';
import { updateStaff } from '@/server/admin/content-users';

const patch = z.strictObject({ name: z.string().trim().min(2, 'Enter a full name').max(100), phone: z.union([z.literal(''), phone]), role: z.enum(ROLES), active: z.boolean() }).partial();
export const PATCH = api({ auth: 'users.write', body: patch }, async ({ ctx, body, user }) => {
  const { user: saved, before } = await updateStaff(user!.id, idOf(ctx), body);
  await audit(ctx, 'user.update', 'user', saved.id, { before, after: { role: saved.role, active: saved.active } });
  return saved;
});
