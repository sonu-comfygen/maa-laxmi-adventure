/** Request schemas shared by forms (react-hook-form) and API handlers, plus response types. */
import { z } from 'zod';
import { ENQUIRY_KINDS, MAX_PARTICIPANTS, TIME_SLOTS } from './constants';
import { todayIST } from './format';

export const name = z.string({ error: 'Enter your full name' }).trim().min(2, 'Enter your full name').max(100);
/** Accepts 98708 43577, 098708 43577 and +91 98708 43577. Stores +919870843577. */
export const phone = z.string({ error: 'Enter your mobile number' }).trim().transform((v) => v.replace(/[\s().-]/g, '').replace(/^0(?=[6-9]\d{9}$)/, '')).pipe(z.string().regex(/^(\+\d{8,15}|[6-9]\d{9})$/, 'Enter a 10-digit mobile number, or include the country code')).transform((v) => (v.startsWith('+') ? v : `+91${v}`));
export const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address'));
const optional = <T extends z.ZodType>(s: T) => z.union([z.literal('').transform(() => undefined), s]).optional();
const slug = z.string().regex(/^[a-z0-9-]+$/).max(80);
export const password = z.string().min(10, 'Use at least 10 characters').max(128);
export const loginSchema = z.object({ email, password: z.string().min(1, 'Enter your password').max(128) });

const isDate = (v: string) => { const d = new Date(`${v}T00:00:00Z`); return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === v; };
const twoYears = () => { const d = new Date(`${todayIST()}T00:00:00Z`); d.setUTCFullYear(d.getUTCFullYear() + 2); return d.toISOString().slice(0, 10); };
export const enquirySchema = z.object({
  kind: z.enum(ENQUIRY_KINDS), name, phone, email: optional(email), company: z.string().trim().max(120).optional(),
  activity: optional(slug), package: optional(slug),
  preferredDate: optional(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date').refine(isDate, 'Choose a real date').refine((v) => v >= todayIST(), 'Choose today or a later date').refine((v) => v <= twoYears(), 'Choose a date within two years')),
  preferredTime: z.enum(TIME_SLOTS).default('any'),
  participants: z.number({ error: 'Enter the number of people' }).int('Use a whole number').min(1, 'At least 1 person').max(MAX_PARTICIPANTS, `For more than ${MAX_PARTICIPANTS} people, please call us`),
  message: z.string().trim().max(2000, 'Keep this under 2000 characters').optional(), page: z.string().max(200).optional(),
  /** Honeypot: people never see it. */ website: z.string().max(200).optional(),
}).superRefine((v, ctx) => {
  if (v.kind === 'activity' && !v.activity) ctx.addIssue({ code: 'custom', path: ['activity'], message: 'Choose an activity' });
  if (v.kind === 'package' && !v.package) ctx.addIssue({ code: 'custom', path: ['package'], message: 'Choose a package' });
  if (v.kind !== 'general' && !v.preferredDate) ctx.addIssue({ code: 'custom', path: ['preferredDate'], message: 'Choose a date' });
});
export type EnquiryInput = z.input<typeof enquirySchema>;
/** POST /api/enquiries. `reference` is what the visitor quotes. It is a request, never a confirmed booking. */
export type EnquiryResponse = { ok: true; reference: string };
