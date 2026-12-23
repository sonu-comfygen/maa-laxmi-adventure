/** Staff accounts. Every change runs under one lock, so two admins acting at once cannot remove each other. */
import { randomInt } from 'node:crypto';
import { connect } from '@/server/db';
import { destroyAllSessions, hashPassword } from '@/server/auth';
import { ApiError } from '@/server/http';
import { withLock } from '@/server/lock';
import { User, type UserRow } from '@/server/models';
import type { Role } from '@/lib/constants';
import { contains, PAGE_SIZE } from './content';

export type StaffView = { id: string; name: string; email: string; phone: string; role: Role; active: boolean; lastLoginAt: string | null; createdAt: string };
const view = (u: UserRow): StaffView => ({ id: String(u._id), name: u.name, email: u.email, phone: u.phone ?? '', role: u.role, active: u.active, lastLoginAt: u.lastLoginAt ? new Date(u.lastLoginAt).toISOString() : null, createdAt: new Date(u.createdAt).toISOString() });

/** The session was checked when the request started; by now another admin may have removed this one. */
async function assertActingAdmin(id: string) {
  if (!(await User.exists({ _id: id, role: 'admin', active: true }))) throw new ApiError(403, 'Your account no longer has access to this.', 'forbidden');
}
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
const temporaryPassword = () => Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')).join('-');

export async function listStaff(o: { q: string; status: string; page: number }) {
  await connect();
  const filter: Record<string, unknown> = {};
  if (o.q) filter.$or = [{ name: contains(o.q) }, { email: contains(o.q) }];
  if (o.status === 'active' || o.status === 'inactive') filter.active = o.status === 'active';
  const [rows, total] = await Promise.all([User.find(filter).sort({ active: -1, name: 1 }).skip((o.page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean<UserRow[]>(), User.countDocuments(filter)]);
  return { items: rows.map(view), total, page: o.page, pageSize: PAGE_SIZE };
}
export async function createStaff(actorId: string, i: { name: string; email: string; phone?: string; role: Role }) {
  await connect();
  const password = temporaryPassword();
  const passwordHash = await hashPassword(password);
  return withLock('staff', async () => {
    await assertActingAdmin(actorId);
    if (await User.exists({ email: i.email })) throw new ApiError(409, 'An account with this email already exists.', 'duplicate', { email: 'Already in use' });
    const u = await User.create({ ...i, passwordHash });
    return { user: view(u.toObject() as UserRow), password };
  });
}
export async function updateStaff(actorId: string, id: string, i: { name?: string; phone?: string; role?: Role; active?: boolean }) {
  return withLock('staff', async () => {
    await assertActingAdmin(actorId);
    const before = await User.findOne({ _id: id }).lean<UserRow>();
    if (!before) throw new ApiError(404, 'Not found.', 'not_found');
    const roleChanged = i.role !== undefined && i.role !== before.role;
    const activeChanged = i.active !== undefined && i.active !== before.active;
    if (id === actorId && (roleChanged || activeChanged)) throw new ApiError(409, 'You cannot change your own role or switch off your own account. Ask another admin.', 'self');
    const losesAdmin = before.role === 'admin' && before.active && ((roleChanged && i.role !== 'admin') || i.active === false);
    if (losesAdmin && !(await User.exists({ _id: { $ne: id }, role: 'admin', active: true }))) throw new ApiError(409, 'This is the last active admin.', 'last_admin');
    const after = await User.findByIdAndUpdate(id, { $set: i }, { returnDocument: 'after', runValidators: true }).lean<UserRow>();
    if (roleChanged || activeChanged) await destroyAllSessions(id);
    return { user: view(after as UserRow), before: { role: before.role, active: before.active } };
  });
}
export async function resetStaffPassword(actorId: string, id: string) {
  if (id === actorId) throw new ApiError(409, 'Change your own password from your account page instead.', 'self');
  const password = temporaryPassword();
  const passwordHash = await hashPassword(password);
  return withLock('staff', async () => {
    await assertActingAdmin(actorId);
    const u = await User.findOneAndUpdate({ _id: id }, { $set: { passwordHash } }, { returnDocument: 'after' }).lean<UserRow>();
    if (!u) throw new ApiError(404, 'Not found.', 'not_found');
    await destroyAllSessions(id);
    return { user: view(u), password };
  });
}
