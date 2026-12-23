/** Read-only queries for public pages. Everything returned is plain, serialisable and safe to pass to a client island. */
import { connect } from './db';
import { env } from './env';
import { fileRows } from './files';
import { Activity, GalleryItem, Package, Review, type ActivityRow, type GalleryRow, type PackageRow, type ReviewRow } from './models';
import type { Category, GalleryCategory, Layout } from '@/lib/constants';

export type Img = { src: string; alt: string; position?: string; credit?: string; creditUrl?: string };
export type Seo = { title?: string; description?: string; ogImage?: string; noindex?: boolean };
export type ActivityView = {
  slug: string; name: string; category: Category; layout: Layout; tagline: string; summary: string; description: string; highlights: string[];
  facts: { label: string; value: string }[]; options: { name: string; detail: string; meta: string; pricePaise: number | null }[]; requirements: string[];
  location: string; duration: string; season: string; pricePaise: number | null; priceNote: string; hero: Img | null; images: Img[]; videoUrl: string;
  faqs: { q: string; a: string }[]; featured: boolean; seo: Seo; updatedAt: string;
};
export type PackageView = {
  slug: string; name: string; tagline: string; summary: string; description: string; activities: { slug: string; name: string }[]; duration: string; groupSize: string;
  inclusions: string[]; exclusions: string[]; pricePaise: number | null; priceNote: string; hero: Img | null; images: Img[]; badge: string; featured: boolean; seo: Seo; updatedAt: string;
};
export type ReviewView = { name: string; activity: string; rating: number; text: string; source: string; sourceUrl: string; date: string; photo: Img | null };
export type GalleryView = Img & { category: GalleryCategory; videoUrl: string };

export const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const img = (i: unknown): Img | null => { const x = i as Img | null | undefined; return x?.src ? { src: x.src, alt: x.alt ?? '', position: x.position || undefined, credit: x.credit || undefined, creditUrl: x.creditUrl || undefined } : null; };
const imgs = (l: unknown[] | undefined): Img[] => (l ?? []).map(img).filter((i) => i !== null);

const toActivity = (a: ActivityRow): ActivityView => plain({
  slug: a.slug, name: a.name, category: a.category, layout: a.layout, tagline: a.tagline, summary: a.summary, description: a.description, highlights: a.highlights,
  facts: a.facts, options: a.options.map((o) => ({ name: o.name, detail: o.detail, meta: o.meta, pricePaise: o.pricePaise ?? null })), requirements: a.requirements,
  location: a.location, duration: a.duration, season: a.season, pricePaise: a.pricePaise ?? null, priceNote: a.priceNote, hero: img(a.hero), images: imgs(a.images), videoUrl: a.videoUrl,
  faqs: a.faqs, featured: a.featured, seo: a.seo ?? {}, updatedAt: new Date(a.updatedAt).toISOString(),
}) as ActivityView;
export async function listActivities(): Promise<ActivityView[]> {
  if (!env.hasDb) return fileRows().activities.map(toActivity);
  await connect();
  return (await Activity.find({ status: 'published' }).sort({ order: 1, name: 1 }).lean<ActivityRow[]>()).map(toActivity);
}
export const getActivity = async (slug: string): Promise<ActivityView | null> => (await listActivities()).find((a) => a.slug === slug) ?? null;

/** Activities that are not published are dropped from a package's list, so no link leads nowhere. */
export async function listPackages(): Promise<PackageView[]> {
  const activities = await listActivities();
  let rows: PackageRow[];
  if (env.hasDb) { await connect(); rows = await Package.find({ status: 'published' }).sort({ order: 1, name: 1 }).lean<PackageRow[]>(); } else rows = fileRows().packages;
  return rows.map((p) => plain({
    slug: p.slug, name: p.name, tagline: p.tagline, summary: p.summary, description: p.description,
    activities: p.activities.flatMap((s) => { const a = activities.find((x) => x.slug === s); return a ? [{ slug: a.slug, name: a.name }] : []; }),
    duration: p.duration, groupSize: p.groupSize, inclusions: p.inclusions, exclusions: p.exclusions, pricePaise: p.pricePaise ?? null, priceNote: p.priceNote,
    hero: img(p.hero), images: imgs(p.images), badge: p.badge, featured: p.featured, seo: p.seo ?? {}, updatedAt: new Date(p.updatedAt).toISOString(),
  }) as PackageView);
}
export const getPackage = async (slug: string): Promise<PackageView | null> => (await listPackages()).find((p) => p.slug === slug) ?? null;

/** Genuine reviews added by staff. Empty until there are some. */
export async function listReviews(o: { activity?: string; limit?: number } = {}): Promise<ReviewView[]> {
  if (!env.hasDb) return [];
  await connect();
  const rows = await Review.find({ status: 'published', ...(o.activity ? { activity: o.activity } : {}) }).sort({ createdAt: -1 }).limit(o.limit ?? 12).lean<ReviewRow[]>();
  return rows.map((r) => ({ name: r.name, activity: r.activity, rating: r.rating, text: r.text, source: r.source, sourceUrl: r.sourceUrl, date: r.date, photo: img(r.photo) }));
}
export async function listGallery(): Promise<GalleryView[]> {
  let rows: GalleryRow[];
  if (env.hasDb) { await connect(); rows = await GalleryItem.find({ published: true }).sort({ order: 1, _id: 1 }).lean<GalleryRow[]>(); } else rows = fileRows().gallery;
  return rows.map((g) => ({ ...(img(g.image) as Img), category: g.category as GalleryCategory, videoUrl: g.videoUrl }));
}
