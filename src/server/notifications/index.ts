/** Email alert for a new enquiry. It runs after the answer is on its way and never throws, so a mail problem cannot lose an enquiry. */
import { waitUntil } from '@vercel/functions';
import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../env';
import { Enquiry, type EnquiryRow } from '../models';
import { getSetting } from '../settings';
import { enquiryMail } from './template';

const pending = new Set<Promise<void>>();
export function notifyEnquiry(e: EnquiryRow): void {
  const job = send(e).catch((err) => console.error('[notify]', e.reference, (err as Error).message)).finally(() => pending.delete(job));
  pending.add(job);
  // Vercel stops a function once it has answered, unless it is told to wait. Does nothing elsewhere.
  waitUntil(job);
}
/** Wait for messages in progress (tests). */
export async function flushNotifications(): Promise<void> { while (pending.size) await Promise.all(pending); }

async function send(e: EnquiryRow): Promise<void> {
  const business = await getSetting('business');
  const to = env.notifyEmail || business.email;
  let notified: 'sent' | 'skipped' | 'failed' = 'skipped';
  if (env.smtp.host && env.smtp.from && to) {
    try { await transport().sendMail({ from: env.smtp.from, to, replyTo: e.email || undefined, ...enquiryMail(e, business, `${env.siteUrl}/admin/enquiries/${String(e._id)}`) }); notified = 'sent'; }
    catch (err) { notified = 'failed'; console.error('[notify]', e.reference, (err as Error).message); }
  }
  // Not an edit: the version staff may already have open stays valid.
  await Enquiry.updateOne({ _id: e._id }, { $set: { notified } }, { timestamps: false });
}

let mailer: { key: string; t: Transporter } | undefined;
function transport(): Transporter {
  const { host, port, user, pass } = env.smtp, key = [host, port, user, pass].join('|');
  if (mailer?.key !== key) mailer = { key, t: nodemailer.createTransport({ host, port, secure: port === 465, requireTLS: env.isProd && port !== 465, auth: user ? { user, pass } : undefined, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 }) };
  return mailer.t;
}
