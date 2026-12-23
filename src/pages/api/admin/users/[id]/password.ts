import { api, audit } from '@/server/http';
import { idOf } from '@/server/admin/content';
import { resetStaffPassword } from '@/server/admin/content-users';

export const POST = api({ auth: 'users.write', limit: { name: 'admin-users', max: 60, windowSec: 600 } }, async ({ ctx, user }) => {
  const out = await resetStaffPassword(user!.id, idOf(ctx));
  await audit(ctx, 'user.password_reset', 'user', out.user.id, { email: out.user.email });
  return out;
});
