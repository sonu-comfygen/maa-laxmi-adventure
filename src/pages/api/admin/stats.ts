import { api } from '@/server/http';
import { stats } from '@/server/admin/ops';
export const GET = api({ auth: 'admin.view' }, ({ user }) => stats(user!));
