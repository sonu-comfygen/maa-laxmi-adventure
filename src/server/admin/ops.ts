/** Queries and changes for enquiries, the audit log and the dashboard. */
import { z } from 'zod';
import type { APIContext } from 'astro';
import type { PipelineStage } from 'mongoose';
import { connect } from '@/server/db';
import { ApiError } from '@/server/http';
import { can, type SessionUser } from '@/server/auth';
import { Activity, AuditLog, Enquiry, GalleryItem, Package, Review, type EnquiryRow } from '@/server/models';
import { ENQUIRY_KINDS, ENQUIRY_STATUS, ENQUIRY_STATUS_LABEL, TIME_LABEL, type EnquiryKind, type EnquiryStatus, type TimeSlot } from '@/lib/constants';
import { KIND_LABEL } from '@/lib/admin-schemas';
import { todayIST } from '@/lib/format';
import { conflict, contains, PAGE_SIZE } from './content';
import { version } from './content-schemas';
import { csv } from './csv';

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date').refine((v) => { const d = new Date(`${v}T00:00:00Z`); return !Number.isNaN(+d) && d.toISOString().startsWith(v); }, 'That date does not exist');
/** An empty query value means "not set". */
const blank = <T extends z.ZodType>(s: T) => z.union([z.literal('').transform(() => undefined), s]).optional();
const baseQuery = z.object({ q: z.string().trim().max(100).default(''), page: z.coerce.number().int().min(1).max(100000).default(1), from: blank(ymd), to: blank(ymd) });
export const readQuery = <T extends z.ZodType>(ctx: APIContext, schema: T): z.infer<T> => schema.parse(Object.fromEntries(ctx.url.searchParams)) as z.infer<T>;
/** Phone search ignores spaces, dashes and the country code. Null when the text is not part of a number. */
const phonePart = (s: string): RegExp | null => { if (!/^[+\d\s()-]+$/.test(s)) return null; const d = s.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, ''); return d.length >= 3 ? new RegExp(d) : null; };
/** Start of an Indian calendar day, `add` days later. */
const istStart = (ymdText: string, add = 0): Date => new Date(+new Date(`${ymdText}T00:00:00+05:30`) + add * 864e5);
const range = (from?: string, to?: string) => ({ ...(from ? { $gte: istStart(from) } : {}), ...(to ? { $lt: istStart(to, 1) } : {}) });
const iso = (d: Date | string): string => new Date(d).toISOString();

/* ---------- enquiries ---------- */
export const enquiryQuery = baseQuery.extend({
  status: blank(z.enum(ENQUIRY_STATUS)), kind: blank(z.enum(ENQUIRY_KINDS)), /** Activity slug. */ activity: blank(z.string().regex(/^[a-z0-9-]{1,80}$/)), package: blank(z.string().regex(/^[a-z0-9-]{1,80}$/)),
  /** Which date the range applies to. */ by: z.enum(['received', 'visit']).default('received'),
});
export type EnquiryFilters = z.infer<typeof enquiryQuery>;
export type EnquiryView = {
  id: string; version: string; reference: string; kind: EnquiryKind; name: string; phone: string; email: string; company: string; activity: { slug: string; name: string }; package: { slug: string; name: string }; about: string;
  preferredDate: string; preferredTime: TimeSlot; participants: number; message: string; status: EnquiryStatus; createdAt: string; notified: string; page: string;
  notes: { text: string; by: string; at: string }[]; history: { from: string; to: string; by: string; at: string }[];
};
export const enquiryView = (e: EnquiryRow): EnquiryView => ({
  id: String(e._id), version: iso(e.updatedAt), reference: e.reference, kind: e.kind, name: e.name, phone: e.phone, email: e.email, company: e.company,
  activity: { slug: e.activitySlug, name: e.activityName }, package: { slug: e.packageSlug, name: e.packageName }, about: e.packageName || e.activityName || (e.kind === 'group' ? 'Group plan' : 'General question'),
  preferredDate: e.preferredDate, preferredTime: e.preferredTime, participants: e.participants, message: e.message, status: e.status, createdAt: iso(e.createdAt), notified: e.notified, page: e.page,
  notes: e.notes.map((n) => ({ text: n.text, by: n.by ?? '', at: iso(n.at) })), history: e.history.map((h) => ({ from: h.from ?? '', to: h.to ?? '', by: h.by ?? '', at: iso(h.at) })),
});
function where(f: EnquiryFilters): Record<string, unknown> {
  const and: Record<string, unknown>[] = [];
  if (f.q) { const re = contains(f.q), ph = phonePart(f.q); and.push({ $or: [...['reference', 'name', 'email', 'company', 'message', 'activityName', 'packageName'].map((k) => ({ [k]: re })), ...(ph ? [{ phone: ph }] : [])] }); }
  if (f.status) and.push({ status: f.status });
  if (f.kind) and.push({ kind: f.kind });
  if (f.activity) and.push({ activitySlug: f.activity });
  if (f.package) and.push({ packageSlug: f.package });
  if (f.from || f.to) and.push(f.by === 'visit' ? { preferredDate: { ...(f.from ? { $gte: f.from } : { $gt: '' }), ...(f.to ? { $lte: f.to } : {}) } } : { createdAt: range(f.from, f.to) });
  return and.length ? { $and: and } : {};
}
export async function listEnquiries(f: EnquiryFilters) {
  await connect();
  const w = where(f);
  const [rows, total] = await Promise.all([Enquiry.find(w).sort({ createdAt: -1, _id: -1 }).skip((f.page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean<EnquiryRow[]>(), Enquiry.countDocuments(w)]);
  return { items: rows.map(enquiryView), total, page: f.page, pageSize: PAGE_SIZE };
}
export async function getEnquiry(id: string): Promise<EnquiryView | null> { await connect(); const e = await Enquiry.findById(id).lean<EnquiryRow>(); return e ? enquiryView(e) : null; }

export const enquiryPatch = z.strictObject({ status: z.enum(ENQUIRY_STATUS).optional(), note: z.string().trim().min(1, 'Write a note').max(2000, 'Keep this under 2000 characters').optional(), version }).refine((v) => v.status || v.note, 'Nothing to change');
/** Status and note go in with one write. The version in the filter lets only one of two simultaneous changes through. */
export async function updateEnquiry(id: string, i: z.infer<typeof enquiryPatch>, by: string): Promise<{ after: EnquiryView; from: string }> {
  await connect();
  const now = await Enquiry.findById(id).lean<EnquiryRow>();
  if (!now) throw new ApiError(404, 'We could not find that enquiry.', 'not_found');
  const moved = i.status && i.status !== now.status;
  const saved = await Enquiry.findOneAndUpdate({ _id: id, updatedAt: new Date(i.version) }, {
    ...(moved ? { $set: { status: i.status } } : {}),
    $push: { ...(moved ? { history: { from: now.status, to: i.status, by, at: new Date() } } : {}), ...(i.note ? { notes: { text: i.note, by, at: new Date() } } : {}) },
  } as never, { returnDocument: 'after', runValidators: true }).lean<EnquiryRow>();
  if (!saved) throw conflict();
  return { after: enquiryView(saved), from: now.status };
}
export const EXPORT_LIMIT = 10_000;
export async function exportEnquiries(f: EnquiryFilters): Promise<{ file: string; count: number }> {
  await connect();
  const rows = (await Enquiry.find(where(f)).sort({ createdAt: -1 }).limit(EXPORT_LIMIT).lean<EnquiryRow[]>()).map(enquiryView);
  const at = (d: string) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata', dateStyle: 'short', timeStyle: 'short' }).format(new Date(d));
  return { count: rows.length, file: csv(
    ['Reference', 'Received (IST)', 'Status', 'Type', 'Name', 'Phone', 'Email', 'Company or group', 'Activity', 'Package', 'Preferred date', 'Preferred time', 'People', 'Message', 'Internal notes'],
    rows.map((e) => [e.reference, at(e.createdAt), ENQUIRY_STATUS_LABEL[e.status], KIND_LABEL[e.kind], e.name, e.phone, e.email, e.company, e.activity.name, e.package.name, e.preferredDate, TIME_LABEL[e.preferredTime], e.participants, e.message, e.notes.map((n) => `${at(n.at)} ${n.by}: ${n.text}`).join('\n')]),
  ) };
}
export async function newEnquiryCount(): Promise<number> { await connect(); return Enquiry.countDocuments({ status: 'new' }); }
/** Everything an enquiry can be about, for the filter. Includes names that are only left in old enquiries. */
export async function enquirySubjects(): Promise<{ slug: string; name: string }[]> {
  await connect();
  const [now, old] = await Promise.all([Activity.find().sort({ order: 1, name: 1 }).select('slug name').lean(), Enquiry.aggregate<{ _id: string; name: string }>([{ $match: { activitySlug: { $gt: '' } } }, { $group: { _id: '$activitySlug', name: { $last: '$activityName' } } }])]);
  return [...now.map((a) => ({ slug: a.slug, name: a.name })), ...old.filter((o) => !now.some((a) => a.slug === o._id)).map((o) => ({ slug: o._id, name: o.name }))];
}

/* ---------- audit ---------- */
export const auditQuery = baseQuery.extend({ entity: blank(z.string().regex(/^[\w-]{1,40}$/)) });
export async function listAudit(f: z.infer<typeof auditQuery>) {
  await connect();
  const re = f.q ? contains(f.q) : null;
  const w = { ...(f.entity ? { entity: f.entity } : {}), ...(re ? { $or: [{ actor: re }, { action: re }, { entityId: re }] } : {}), ...(f.from || f.to ? { createdAt: range(f.from, f.to) } : {}) } as Record<string, unknown>;
  const [total, rows] = await Promise.all([AuditLog.countDocuments(w), AuditLog.find(w).sort({ createdAt: -1, _id: -1 }).skip((f.page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean()]);
  return { items: rows.map((r) => ({ id: String(r._id), at: iso(r.createdAt), actor: r.actor ?? 'system', action: r.action, entity: r.entity ?? '', entityId: r.entityId ?? '', detail: r.detail === undefined || r.detail === null ? '' : JSON.stringify(r.detail), ip: r.ip ?? '' })), total, page: f.page, pageSize: PAGE_SIZE };
}
export type AuditRow = Awaited<ReturnType<typeof listAudit>>['items'][number];
export async function auditEntities(): Promise<string[]> { await connect(); return (await AuditLog.distinct('entity')).filter((e): e is string => Boolean(e)).sort(); }

/* ---------- dashboard ---------- */
export type Performance = { slug: string; name: string; enquiries: number; confirmed: number };
export type Stats = {
  /** Null for staff who may not see enquiries. */
  enquiries: null | { total: number; new: number; confirmed: number; completed: number; thisMonth: number; lastMonth: number; /** Last month up to the same day and time. */ lastMonthToDate: number; months: { key: string; label: string; value: number }[]; activities: Performance[]; packages: Performance[]; latest: EnquiryView[] };
  content: { activities: number; activityDrafts: number; packages: number; packageDrafts: number; photos: number; reviews: number; reviewsPending: number };
};
const monthAdd = (ym: string, n: number): string => { const [y, m] = ym.split('-').map(Number) as [number, number]; return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };
/** Won enquiries: agreed with the customer, whether or not the day has passed. */
const WON = ['confirmed', 'completed'];
const performance = (slug: string, name: string): PipelineStage[] => [
  { $match: { [slug]: { $gt: '' } } }, { $sort: { createdAt: 1 } }, { $group: { _id: `$${slug}`, name: { $last: `$${name}` }, enquiries: { $sum: 1 }, confirmed: { $sum: { $cond: [{ $in: ['$status', WON] }, 1, 0] } } } },
  { $sort: { enquiries: -1, _id: 1 } }, { $limit: 12 }, { $project: { _id: 0, slug: '$_id', name: 1, enquiries: 1, confirmed: 1 } },
];
export async function stats(user: SessionUser): Promise<Stats> {
  await connect();
  const count = (M: { countDocuments: (w: never) => PromiseLike<number> }, w: object) => M.countDocuments(w as never);
  const [activities, activityDrafts, packages, packageDrafts, photos, reviews, reviewsPending] = await Promise.all([
    count(Activity, { status: 'published' }), count(Activity, { status: 'draft' }), count(Package, { status: 'published' }), count(Package, { status: 'draft' }), count(GalleryItem, { published: true }), count(Review, { status: 'published' }), count(Review, { status: 'pending' }),
  ]);
  const content = { activities, activityDrafts, packages, packageDrafts, photos, reviews, reviewsPending };
  if (!can(user, 'enquiries.write')) return { enquiries: null, content };

  const now = new Date(), month = todayIST().slice(0, 7), first = monthAdd(month, -11);
  const start = istStart(`${month}-01`), before = istStart(`${monthAdd(month, -1)}-01`);
  // The same point last month, but never later than its last moment (31 March has no twin in February).
  const twin = new Date(Math.min(+before + (+now - +start), +start));
  const [total, fresh, confirmed, completed, thisMonth, lastMonth, lastMonthToDate, byMonth, perActivity, perPackage, latest] = await Promise.all([
    count(Enquiry, {}), count(Enquiry, { status: 'new' }), count(Enquiry, { status: 'confirmed' }), count(Enquiry, { status: 'completed' }), count(Enquiry, { createdAt: { $gte: start } }), count(Enquiry, { createdAt: { $gte: before, $lt: start } }), count(Enquiry, { createdAt: { $gte: before, $lt: twin } }),
    Enquiry.aggregate<{ _id: string; n: number }>([{ $match: { createdAt: { $gte: istStart(`${first}-01`) } } }, { $group: { _id: { $dateToString: { date: '$createdAt', format: '%Y-%m', timezone: 'Asia/Kolkata' } }, n: { $sum: 1 } } }]),
    Enquiry.aggregate<Performance>(performance('activitySlug', 'activityName')), Enquiry.aggregate<Performance>(performance('packageSlug', 'packageName')),
    Enquiry.find().sort({ createdAt: -1 }).limit(6).lean<EnquiryRow[]>(),
  ]);
  const found = new Map(byMonth.map((x) => [x._id, x.n]));
  const months = Array.from({ length: 12 }, (_, i) => { const key = monthAdd(first, i); return { key, label: new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(new Date(`${key}-01T00:00:00Z`)), value: found.get(key) ?? 0 }; });
  return { enquiries: { total, new: fresh, confirmed, completed, thisMonth, lastMonth, lastMonthToDate, months, activities: perActivity, packages: perPackage, latest: latest.map(enquiryView) }, content };
}
