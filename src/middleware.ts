import { defineMiddleware } from 'astro:middleware';
import { SESSION_COOKIE, isStaff, readSession } from '@/server/auth';
import { env } from '@/server/env';
import { errorResponse, offline } from '@/server/http';
import { findRedirect } from '@/server/admin/content';

export const onRequest = defineMiddleware(async (ctx, next) => {
  const { pathname, search } = ctx.url;
  const isAdmin = /^\/admin(\/|$)/.test(pathname), isApi = pathname.startsWith('/api/');
  ctx.locals.user = null;

  const answer = async (): Promise<Response> => {
    if (!env.hasDb) {
      // The public site works from its data files. Everything that needs the database is closed.
      if (isApi) return errorResponse(offline());
      return isAdmin ? next('/admin/offline') : next();
    }
    if (isAdmin || isApi) {
      const token = ctx.cookies.get(SESSION_COOKIE)?.value;
      if (token) ctx.locals.user = await readSession(token).catch((e) => { console.error('[session]', e); return null; });
    }
    if (isAdmin && !/^\/admin\/login\/?$/.test(pathname) && !isStaff(ctx.locals.user)) return ctx.redirect(`/admin/login?next=${encodeURIComponent(pathname + search)}`);
    const res = await next();
    if (res.status === 404 && ctx.request.method === 'GET' && !isAdmin && !isApi) {
      // The address of a published page was changed in the admin: old links keep working.
      const moved = await findRedirect(pathname).catch(() => null);
      if (moved) return ctx.redirect(moved + search, 301);
    }
    return res;
  };
  const res = await answer();
  const h = res.headers;
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('X-Frame-Options', 'SAMEORIGIN');
  if (!h.has('Referrer-Policy')) h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  // A proxy usually ends https, so the configured address counts too. Browsers ignore this header on plain http.
  if (ctx.url.protocol === 'https:' || env.siteUrl.startsWith('https://')) h.set('Strict-Transport-Security', 'max-age=31536000');
  if (isAdmin || isApi) { h.set('Cache-Control', 'private, no-store'); h.set('X-Robots-Tag', 'noindex, nofollow'); }
  return res;
});
