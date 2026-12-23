/**
 * Creates an administrator, or gives an existing account a new password and the admin role.
 *   npm run create-admin
 * Asks for the email and password, or reads ADMIN_EMAIL, ADMIN_PASSWORD and ADMIN_NAME. Without a password it makes a random one and prints it once.
 */
import { randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import mongoose from 'mongoose';
import { z } from 'zod';
import { password as passwordRule } from '@/lib/api-types';
import { hashPassword } from '@/server/auth';
import { connect } from '@/server/db';
import { AuditLog, Session, User } from '@/server/models';

const schema = z.object({ name: z.string().trim().min(2, 'Name: at least 2 characters').max(100), email: z.string().trim().toLowerCase().pipe(z.email('Email: enter a valid address')), password: passwordRule });

async function ask(question: string, hidden = false): Promise<string> {
  if (!process.stdin.isTTY) return '';
  process.stdout.write(`${question}: `);
  // The password is read with output muted, so it never appears on screen.
  const output = hidden ? new Writable({ write: (_chunk, _enc, done) => done() }) : process.stdout;
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  try { return await rl.question(''); } finally { rl.close(); if (hidden) process.stdout.write('\n'); }
}
async function main(): Promise<void> {
  const email = process.env.ADMIN_EMAIL || await ask('Email');
  if (!email) throw new Error('Set ADMIN_EMAIL, or run this in a terminal.');
  const typed = process.env.ADMIN_PASSWORD || await ask('Password (10 characters or more, hidden; empty makes a random one)', true);
  const generated = typed ? '' : randomBytes(15).toString('base64url');
  const parsed = schema.safeParse({ email, password: typed || generated, name: process.env.ADMIN_NAME || 'Administrator' });
  if (!parsed.success) throw new Error(parsed.error.issues.map((i) => i.message).join('\n'));
  const { password, ...user } = parsed.data;

  await connect();
  const passwordHash = await hashPassword(password);
  const existing = await User.findOne({ email: user.email });
  if (existing) {
    existing.set({ passwordHash, role: 'admin', active: true });
    await existing.save();
    await Session.deleteMany({ user: existing._id });
  } else await User.create({ ...user, passwordHash, role: 'admin', active: true });
  await AuditLog.create({ actor: 'create-admin script', action: existing ? 'user.admin_reset' : 'user.admin_create', entity: 'user', entityId: user.email });
  console.log(existing ? `Updated ${user.email}: administrator with a new password. Old sessions were signed out.` : `Created administrator ${user.email}. Sign in at /admin/login.`);
  if (generated) console.log(`Password: ${generated}\nIt is shown only now. Change it after signing in, under Your account.`);
}
main()
  .catch((e: unknown) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
