import { api } from '@/server/http';
import { auditQuery, listAudit, readQuery } from '@/server/admin/ops';
export const GET = api({ auth: 'users.write' }, ({ ctx }) => listAudit(readQuery(ctx, auditQuery)));
