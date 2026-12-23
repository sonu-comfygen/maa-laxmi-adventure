import { z } from 'zod';
import { phone } from '@/lib/api-types';
import { ROLES } from '@/lib/constants';
import { api, audit } from '@/server/http';
import { listQuery, queryOf } from '@/server/admin/content';
import { createStaff, listStaff } from '@/server/admin/content-users';

const create = z.strictObject({ name: z.string().trim().min(2, 'Enter a full name').max(100), email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')), phone: z.union([z.literal(''), phone]).optional(), role: z.enum(ROLES) });
export const GET = api({ auth: 'users.write' }, async ({ ctx }) => listStaff(queryOf(ctx, listQuery)));
export const POST = api({ auth: 'users.write', body: create, limit: { name: 'admin-users', max: 60, windowSec: 600 } }, async ({ ctx, body, user }) => {
  const out = await createStaff(user!.id, body);
  await audit(ctx, 'user.create', 'user', out.user.id, { email: out.user.email, role: out.user.role });
  return out;
});
