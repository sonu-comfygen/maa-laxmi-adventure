/** Shared create, read, update and delete for the content collections, with version checks, safe slugs and audit entries. */
import type { APIContext } from 'astro';
import { z } from 'zod';
import type { Model } from 'mongoose';
import { connect } from '@/server/db';
import { api, ApiError, audit } from '@/server/http';
import { plain } from '@/server/catalog';
import { Activity, Enquiry, GalleryItem, Package, Review, Setting } from '@/server/models';
import { CONTENT_STATUS } from '@/lib/constants';
import { activityFields, galleryFields, objectId, packageFields, reviewFields, slug as slugSchema, version } from './content-schemas';

// The four models have different row types; every value is validated by zod before it gets here.
type AnyModel = Model<Record<string, unknown>>;
type Row = Record<string, unknown> & { _id: unknown; updatedAt: Date };
type Fields = Record<string, unknown>;
type Sort = Record<string, 1 | -1>;

export const PAGE_SIZE = 25;
export const listQuery = z.object({ q: z.string().trim().max(100).catch(''), status: z.string().max(30).catch(''), page: z.coerce.number().int().min(1).max(10000).catch(1) });
export const queryOf = <T extends z.ZodType>(ctx: APIContext, schema: T): z.infer<T> => schema.parse(Object.fromEntries(ctx.url.searchParams));
export const idOf = (ctx: APIContext): string => { const r = objectId.safeParse(ctx.params.id); if (!r.success) throw new ApiError(404, 'Not found.', 'not_found'); return r.data; };
export const contains = (q: string) => ({ $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' });
export const conflict = () => new ApiError(409, 'Somebody else saved this while you were editing. Copy anything you need, then reload to see their version.', 'conflict');

/* ---------- Old web addresses ---------- */
const PATHS = { activities: 'activities', packages: 'packages' } as const;
type Slugged = keyof typeof PATHS;
const slugModel = (k: Slugged) => ({ activities: Activity, packages: Package })[k] as unknown as AnyModel;

/** Where an old address leads now, or null. Used by the middleware when a page is not found. */
export async function findRedirect(pathname: string): Promise<string | null> {
  const m = pathname.match(/^\/(activities|packages)\/([a-z0-9-]{2,80})\/?$/);
  if (!m) return null;
  await connect();
  const row = await Setting.findOne({ key: 'redirects' }).lean();
  const target = (row?.value as Record<string, { kind: Slugged; id: string }> | undefined)?.[`/${m[1]}/${m[2]}`];
  if (!target || !(target.kind in PATHS)) return null;
  const doc = await slugModel(target.kind).findOne({ _id: target.id, status: 'published' }).select('slug').lean();
  return doc && doc.slug !== m[2] ? `/${PATHS[target.kind]}/${doc.slug}` : null;
}
/** Keeps links, packages, reviews and SEO overrides working after a published address changes. */
async function moveSlug(kind: Slugged, id: string, from: string, to: string) {
  const [a, b] = [`/${PATHS[kind]}/${from}`, `/${PATHS[kind]}/${to}`];
  await Setting.updateOne({ key: 'redirects' }, { $setOnInsert: { value: {} } }, { upsert: true });
  await Setting.updateOne({ key: 'redirects' }, { $set: { [`value.${a}`]: { kind, id } }, $unset: { [`value.${b}`]: 1 } });
  await Setting.updateOne({ key: 'seo', [`value.pages.${a}`]: { $exists: true } }, { $rename: { [`value.pages.${a}`]: `value.pages.${b}` } });
  // Bookkeeping, not an edit: open editors stay valid.
  const quiet = { timestamps: false } as const;
  if (kind === 'activities') await Promise.all([
    Package.updateMany({ activities: from }, { $set: { 'activities.$': to } }, quiet), Review.updateMany({ activity: from }, { $set: { activity: to } }, quiet), Enquiry.updateMany({ activitySlug: from }, { $set: { activitySlug: to } }, quiet),
  ]);
  else await Enquiry.updateMany({ packageSlug: from }, { $set: { packageSlug: to } }, quiet);
}
async function assertSlugFree(model: AnyModel, slug: unknown, exceptId?: string) {
  if (typeof slug !== 'string') return;
  if (await model.exists({ slug, ...(exceptId ? { _id: { $ne: exceptId } } : {}) })) throw new ApiError(409, 'That web address is already used. Choose another one.', 'duplicate', { slug: 'Already used by another page' });
}

/* ---------- Rules before saving ---------- */
type Rule = (next: Fields, current: Row | null) => Promise<void> | void;
/** Changes that publish must pass a completeness check. Already published pages stay editable. */
const publishing = (next: Fields, current: Row | null) => next.status === 'published' && current?.status !== 'published';
function assertComplete(next: Fields, current: Row | null, needs: Record<string, string>) {
  if (!publishing(next, current)) return;
  const merged = { ...current, ...next };
  const fields = Object.fromEntries(Object.entries(needs).filter(([k]) => { const v = merged[k]; return v == null || v === '' || (Array.isArray(v) && v.length === 0); }));
  if (Object.keys(fields).length) throw new ApiError(422, `Not ready to publish. ${Object.values(fields).join('. ')}.`, 'incomplete', fields);
}
const NEEDS = { summary: 'Add a short summary', description: 'Add a description', hero: 'Add a main photo' };
const activityRule: Rule = (next, current) => assertComplete(next, current, NEEDS);
const packageRule: Rule = async (next, current) => {
  if (Array.isArray(next.activities) && next.activities.length !== (await Activity.countDocuments({ slug: { $in: next.activities } }))) throw new ApiError(422, 'One of the activities no longer exists. Reload the page and choose again.', 'validation', { activities: 'Choose activities from the list' });
  assertComplete(next, current, NEEDS);
};
const reviewRule: Rule = async (next) => {
  if (next.activity && !(await Activity.exists({ slug: String(next.activity) }))) throw new ApiError(422, 'Choose an activity.', 'validation', { activity: 'Choose an activity' });
};

/* ---------- Resources ---------- */
type Resource = {
  entity: string; model: AnyModel; fields: z.ZodObject; needs: z.ZodObject; search: string[]; statuses: readonly string[]; sort: Sort; omit: string;
  slugged?: Slugged; rule?: Rule; /** Runs after a row is deleted. */ after?: (row: Row) => Promise<unknown>;
};
const HEAVY = '-description -faqs -images -inclusions -exclusions -highlights -facts -options -requirements -seo';
/** Fields a create call must contain. Everything else falls back to the model default. */
const pick = (s: z.ZodObject, keys: string[]) => s.partial().extend(Object.fromEntries(keys.map((k) => [k, s.shape[k]!]))) as unknown as z.ZodObject;
const m = (x: unknown) => x as AnyModel;

export const resources = {
  activities: { entity: 'activity', model: m(Activity), fields: activityFields, needs: pick(activityFields, ['slug', 'name', 'category']), search: ['name', 'slug', 'tagline', 'location'], statuses: CONTENT_STATUS, sort: { order: 1, name: 1 }, omit: HEAVY, slugged: 'activities', rule: activityRule,
    // Enquiries keep the name they were made with. Links to the deleted page are removed.
    after: (row) => Promise.all([Package.updateMany({ activities: String(row.slug) }, { $pull: { activities: String(row.slug) } }, { timestamps: false }), Review.updateMany({ activity: String(row.slug) }, { $set: { activity: '' } }, { timestamps: false })]) },
  packages: { entity: 'package', model: m(Package), fields: packageFields, needs: pick(packageFields, ['slug', 'name']), search: ['name', 'slug', 'tagline'], statuses: CONTENT_STATUS, sort: { order: 1, name: 1 }, omit: HEAVY, slugged: 'packages', rule: packageRule },
  reviews: { entity: 'review', model: m(Review), fields: reviewFields, needs: pick(reviewFields, ['name', 'rating', 'text', 'source']).extend({ confirmGenuine: z.literal(true, { error: 'Confirm that this is a genuine review' }) }), search: ['name', 'activity', 'text', 'source'], statuses: ['pending', 'published', 'hidden'], sort: { createdAt: -1 }, omit: '', rule: reviewRule },
  gallery: { entity: 'gallery', model: m(GalleryItem), fields: galleryFields, needs: pick(galleryFields, ['image', 'category']), search: ['image.alt', 'image.credit'], statuses: ['published', 'hidden'], sort: { order: 1, _id: 1 }, omit: '' },
} satisfies Record<string, Resource>;
export type ResourceKey = keyof typeof resources;

const view = (row: unknown) => { const { _id, __v, ...rest } = plain(row) as Record<string, unknown>; void __v; return { id: String(_id), ...rest } as Record<string, unknown> & { id: string; updatedAt: string }; };

export async function listRows(key: ResourceKey, o: { q?: string; status?: string; page?: number; size?: number }) {
  await connect();
  const r: Resource = resources[key];
  const filter: Record<string, unknown> = {};
  if (o.q) filter.$or = r.search.map((f) => ({ [f]: contains(o.q as string) }));
  if (o.status && r.statuses.includes(o.status)) { if (key === 'gallery') filter.published = o.status === 'published'; else filter.status = o.status; }
  const size = o.size ?? PAGE_SIZE;
  const page = o.page ?? 1;
  const [rows, total] = await Promise.all([r.model.find(filter).select(r.omit).sort(r.sort).skip((page - 1) * size).limit(size).lean(), r.model.countDocuments(filter)]);
  return { items: rows.map(view), total, page, pageSize: size };
}
export async function getRow(key: ResourceKey, id: string) {
  await connect();
  const row = await resources[key].model.findById(id).lean();
  return row ? view(row) : null;
}

/** Every activity, for choosing one in another form. */
export async function activityOptions(): Promise<{ slug: string; name: string; status: string }[]> {
  await connect();
  return (await Activity.find().sort({ order: 1, name: 1 }).select('slug name status').lean()).map((a) => ({ slug: a.slug, name: a.name, status: a.status }));
}

/** GET list and POST create for /api/admin/<key> */
export function collectionRoutes(key: ResourceKey, size = PAGE_SIZE) {
  const r: Resource = resources[key];
  return {
    GET: api({ auth: 'content.write' }, async ({ ctx }) => listRows(key, { ...queryOf(ctx, listQuery), size })),
    POST: api({ auth: 'content.write', body: r.needs }, async ({ ctx, body }) => {
      await connect();
      const { confirmGenuine: _genuine, ...rest } = body as Fields;
      const next = rest;
      if (r.slugged) await assertSlugFree(r.model, next.slug);
      await r.rule?.(next, null);
      const doc = await r.model.create(next);
      if (r.slugged) await Setting.updateOne({ key: 'redirects' }, { $unset: { [`value./${PATHS[r.slugged]}/${next.slug}`]: 1 } });
      await audit(ctx, `${r.entity}.create`, r.entity, String(doc._id), { name: next.name, status: next.status });
      return Response.json(view(doc.toObject()), { status: 201, headers: { 'cache-control': 'no-store' } });
    }),
  };
}
/** GET, PATCH and DELETE for /api/admin/<key>/[id] */
export function itemRoutes(key: ResourceKey) {
  const r: Resource = resources[key];
  const patch = r.fields.partial().extend({ version, confirmSlugChange: z.boolean().optional() });
  return {
    GET: api({ auth: 'content.write' }, async ({ ctx }) => {
      const row = await getRow(key, idOf(ctx));
      if (!row) throw new ApiError(404, 'Not found.', 'not_found');
      return row;
    }),
    PATCH: api({ auth: 'content.write', body: patch }, async ({ ctx, body }) => {
      const id = idOf(ctx);
      await connect();
      const { version: seen, confirmSlugChange, ...rest } = body as Fields & { version: string; confirmSlugChange?: boolean };
      const current = (await r.model.findById(id).lean()) as Row | null;
      if (!current) throw new ApiError(404, 'This was deleted. Go back to the list.', 'not_found');
      if (+new Date(current.updatedAt) !== +new Date(seen)) throw conflict();
      const next = rest;
      const changed = Object.keys(next).filter((k) => JSON.stringify(plain(next[k] ?? null)) !== JSON.stringify(plain(current[k] ?? null)));
      const slugChanged = Boolean(r.slugged) && changed.includes('slug');
      if (slugChanged) {
        await assertSlugFree(r.model, next.slug, id);
        if (current.status === 'published' && !confirmSlugChange) throw new ApiError(409, 'This page is live. Confirm that you want to change its web address.', 'confirm_slug');
      }
      await r.rule?.(next, current);
      // The version is part of the filter, so of two simultaneous saves only one can match.
      const saved = await r.model.findOneAndUpdate({ _id: id, updatedAt: new Date(seen) }, { $set: next }, { returnDocument: 'after', runValidators: true }).lean();
      if (!saved) throw conflict();
      if (slugChanged && r.slugged) await moveSlug(r.slugged, id, String(current.slug), String(next.slug));
      const short = (k: string) => (['status', 'slug', 'pricePaise', 'published', 'rating'].includes(k) ? { from: current[k] ?? null, to: next[k] ?? null } : true);
      await audit(ctx, `${r.entity}.update`, r.entity, id, { changed: Object.fromEntries(changed.map((k) => [k, short(k)])) });
      return view(saved);
    }),
    DELETE: api({ auth: 'content.write' }, async ({ ctx }) => {
      const id = idOf(ctx);
      await connect();
      const current = (await r.model.findById(id).lean()) as Row | null;
      if (!current) throw new ApiError(404, 'Already deleted.', 'not_found');
      await r.model.deleteOne({ _id: id });
      await r.after?.(current);
      await audit(ctx, `${r.entity}.delete`, r.entity, id, { name: current.name, slug: current.slug, image: current.image });
      return { ok: true };
    }),
  };
}
/** Copies a row as a draft with a free address. It is not featured. */
export function duplicateRoute(key: Slugged) {
  const r: Resource = resources[key];
  return api({ auth: 'content.write' }, async ({ ctx }) => {
    await connect();
    const src = (await r.model.findById(idOf(ctx)).lean()) as Row | null;
    if (!src) throw new ApiError(404, 'Not found.', 'not_found');
    const copy: Fields = plain(src);
    for (const k of ['_id', '__v', 'createdAt', 'updatedAt']) delete copy[k];
    const base = String(src.slug).slice(0, 70).replace(/-+$/, '');
    for (let n = 1; n <= 50; n++) {
      const slug = slugSchema.parse(`${base}-copy${n > 1 ? `-${n}` : ''}`);
      if (await r.model.exists({ slug })) continue;
      const doc = await r.model.create({ ...copy, slug, name: `${String(src.name).slice(0, 110)} (copy)`, status: 'draft', featured: false });
      await audit(ctx, `${r.entity}.duplicate`, r.entity, String(doc._id), { from: String(src._id) });
      return { id: String(doc._id) };
    }
    throw new ApiError(409, 'There are too many copies already. Rename or delete some first.', 'duplicate');
  });
}
