import { api, ApiError, rateLimit } from '@/server/http';
import { createSession, destroySession, hashPassword, randomToken, sha256, verifyPassword } from '@/server/auth';
import { connect } from '@/server/db';
import { User, type UserRow } from '@/server/models';
import { loginSchema } from '@/lib/api-types';

/** Checked when there is no such account, so the answer takes the same time either way. */
let dummy: Promise<string> | undefined;

export const POST = api({ body: loginSchema, limit: { name: 'login', max: 30, windowSec: 900 } }, async ({ ctx, body }) => {
  await connect();
  await rateLimit(`login-email:${sha256(body.email)}`, 10, 900);
  const [u, fallback] = await Promise.all([User.findOne({ email: body.email }).select('+passwordHash').lean<UserRow>(), (dummy ??= hashPassword(randomToken()))]);
  const ok = await verifyPassword(body.password, u?.passwordHash ?? fallback);
  if (!ok || !u || !u.active) throw new ApiError(401, 'That email and password do not match.', 'bad_credentials');
  await destroySession(ctx.cookies);
  await createSession(ctx.cookies, u, ctx.request.headers.get('user-agent') ?? '');
  await User.updateOne({ _id: u._id }, { $set: { lastLoginAt: new Date() } });
  return { ok: true };
});
