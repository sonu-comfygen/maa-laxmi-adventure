import { api } from '@/server/http';
import { destroySession } from '@/server/auth';

export const POST = api({}, async ({ ctx }) => { await destroySession(ctx.cookies); return { ok: true }; });
