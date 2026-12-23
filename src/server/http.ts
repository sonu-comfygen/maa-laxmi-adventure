import type { APIContext, APIRoute } from 'astro';
import { z } from 'zod';
import { env } from './env';
import { connect } from './db';
import { AuditLog, RateLimit } from './models';
import { can, type Permission, type SessionUser } from './auth';

/** Throw from anywhere in a handler or service. The message is shown to the user. */
export class ApiError extends Error {
  constructor(public status: number, message: string, public code = 'error', public fields?: Record<string, string>) { super(message); }
}
export const json = (data: unknown, status = 200): Response => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
export const clientIp = (ctx: APIContext): string => {
  if (env.trustProxy) { const f = ctx.request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim(); if (f) return f; }
  try { return ctx.clientAddress; } catch { return 'unknown'; }
};

/** No database, or it does not answer. Forms offer WhatsApp when they see this code. */
export const offline = () => new ApiError(503, 'We cannot take this online right now. Please call us or message us on WhatsApp.', 'offline');

/** Fixed-window limiter backed by MongoDB, so it holds across processes. */
export async function rateLimit(key: string, limit: number, windowSec: number): Promise<void> {
  await connect();
  const slot = Math.floor(Date.now() / 1000 / windowSec);
  const id = `${key}:${slot}`;
  const bump = () => RateLimit.findOneAndUpdate({ key: id }, { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((slot + 2) * windowSec * 1000) } }, { upsert: true, returnDocument: 'after' });
  const row = await bump().catch((e: { code?: number }) => { if (e.code === 11000) return bump(); throw e; });
  if ((row?.count ?? 1) > limit) throw new ApiError(429, 'Too many attempts. Please wait a few minutes and try again.', 'rate_limited');
}

function assertSameOrigin(ctx: APIContext) {
  const origin = ctx.request.headers.get('origin');
  if (!origin) { if (ctx.request.headers.get('sec-fetch-site') === 'cross-site') throw new ApiError(403, 'Request blocked', 'origin'); return; }
  if (origin !== ctx.url.origin && origin !== new URL(env.siteUrl).origin) throw new ApiError(403, 'Request blocked', 'origin');
}

type Opts<S extends z.ZodType | undefined> = {
  body?: S;
  /** 'user' = any signed-in user. A permission name = staff with that permission. */
  auth?: 'user' | Permission;
  limit?: { name: string; max: number; windowSec: number };
};
type Args<S> = { ctx: APIContext; body: S extends z.ZodType ? z.infer<S> : undefined; user: SessionUser | null };

/** Wraps every API handler: origin check, rate limit, auth, zod validation, error mapping. Return a plain object or a Response. */
export function api<S extends z.ZodType | undefined = undefined>(o: Opts<S>, fn: (a: Args<S>) => Promise<unknown>): APIRoute {
  return async (ctx) => {
    try {
      if (!env.hasDb) throw offline();
      if (!['GET', 'HEAD'].includes(ctx.request.method)) assertSameOrigin(ctx);
      if (o.limit) await rateLimit(`${o.limit.name}:${clientIp(ctx)}`, o.limit.max, o.limit.windowSec);
      const user = ctx.locals.user;
      if (o.auth && !user) throw new ApiError(401, 'Please sign in to continue.', 'unauthenticated');
      if (o.auth && o.auth !== 'user' && !can(user, o.auth)) throw new ApiError(403, 'Your account does not have access to this.', 'forbidden');
      let body: unknown;
      if (o.body) {
        const raw = await ctx.request.json().catch(() => { throw new ApiError(400, 'The request could not be read.', 'bad_json'); });
        body = o.body.parse(raw);
      }
      const out = await fn({ ctx, body: body as Args<S>['body'], user });
      return out instanceof Response ? out : json(out ?? { ok: true });
    } catch (e) { return errorResponse(e); }
  };
}
export function errorResponse(e: unknown): Response {
  if (/^Mongo(ose)?(ServerSelection|Network|NotConnected)\w*Error$/.test((e as { name?: string })?.name ?? '')) { console.error('[db]', (e as Error).message); return errorResponse(offline()); }
  if (e instanceof ApiError) return json({ error: { message: e.message, code: e.code, fields: e.fields } }, e.status);
  if (e instanceof z.ZodError) {
    const fields = Object.fromEntries(e.issues.map((i) => [i.path.join('.') || '_', i.message]));
    return json({ error: { message: 'Please check the highlighted fields.', code: 'validation', fields } }, 422);
  }
  if ((e as { code?: number })?.code === 11000) return json({ error: { message: 'That already exists.', code: 'duplicate' } }, 409);
  if ((e as { name?: string })?.name === 'CastError') return json({ error: { message: 'Not found.', code: 'not_found' } }, 404);
  console.error('[api]', e);
  return json({ error: { message: 'Something went wrong on our side. Please try again.', code: 'internal' } }, 500);
}
export async function audit(ctx: APIContext, action: string, entity: string, entityId = '', detail?: unknown): Promise<void> {
  await connect();
  await AuditLog.create({ actor: ctx.locals.user?.email, actorId: ctx.locals.user?.id, action, entity, entityId, detail, ip: clientIp(ctx) });
}
