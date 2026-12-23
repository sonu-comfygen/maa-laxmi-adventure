import { api, ApiError, audit, rateLimit } from '@/server/http';
import { createSession, destroyAllSessions, hashPassword, verifyPassword } from '@/server/auth';
import { connect } from '@/server/db';
import { User, type UserRow } from '@/server/models';
import { passwordChangeSchema } from '@/lib/admin-schemas';

export const POST = api({ auth: 'user', body: passwordChangeSchema }, async ({ ctx, body, user }) => {
  await connect();
  await rateLimit(`password:${user!.id}`, 5, 900);
  const u = await User.findById(user!.id).select('+passwordHash').lean<UserRow>();
  if (!u || !(await verifyPassword(body.current, u.passwordHash))) throw new ApiError(422, 'Your current password is not right.', 'validation', { current: 'Your current password is not right' });
  await User.updateOne({ _id: u._id }, { $set: { passwordHash: await hashPassword(body.next) } });
  await destroyAllSessions(user!.id);
  await createSession(ctx.cookies, u, ctx.request.headers.get('user-agent') ?? '');
  await audit(ctx, 'user.password_change', 'user', user!.id);
  return { ok: true };
});
