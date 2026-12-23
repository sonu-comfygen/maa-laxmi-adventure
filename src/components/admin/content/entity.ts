/** Turns stored rows into complete form values, so every control always has a defined value. */
import type { Category, Layout } from '@/lib/constants';
import type { Img, Seo } from './kit';

export type Kind = 'activities' | 'packages';
export type Status = 'draft' | 'published' | 'archived';
export type Fact = { label: string; value: string };
export type Option = { name: string; detail: string; meta: string; pricePaise: number | null };
type Common = {
  id: string; updatedAt: string; slug: string; name: string; tagline: string; summary: string; description: string; duration: string; pricePaise: number | null; priceNote: string;
  hero: Img | null; images: Img[]; featured: boolean; order: number; status: Status; seo: Seo;
};
export type ActivityForm = Common & { category: Category; layout: Layout; highlights: string[]; facts: Fact[]; options: Option[]; requirements: string[]; location: string; season: string; videoUrl: string; faqs: { q: string; a: string }[] };
export type PackageForm = Common & { activities: string[]; groupSize: string; inclusions: string[]; exclusions: string[]; badge: string };

type Raw = Record<string, unknown>;
const s = (v: unknown) => (typeof v === 'string' ? v : '');
const n = (v: unknown) => (typeof v === 'number' ? v : null);
const list = <T,>(v: unknown, f: (x: Raw) => T): T[] => (Array.isArray(v) ? v.map((x) => f(x as Raw)) : []);
const strings = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
const img = (x: Raw): Img => ({ src: s(x.src), alt: s(x.alt), ...(x.position ? { position: s(x.position) } : {}), ...(x.credit ? { credit: s(x.credit) } : {}), ...(x.creditUrl ? { creditUrl: s(x.creditUrl) } : {}) });
const hero = (v: unknown) => (v && (v as Raw).src ? img(v as Raw) : null);
const seo = (v: unknown): Seo => { const x = (v ?? {}) as Raw; return { title: s(x.title), description: s(x.description), ogImage: s(x.ogImage), noindex: Boolean(x.noindex) }; };
const common = (r: Raw): Common => ({
  id: s(r.id), updatedAt: s(r.updatedAt), slug: s(r.slug), name: s(r.name), tagline: s(r.tagline), summary: s(r.summary), description: s(r.description), duration: s(r.duration), pricePaise: n(r.pricePaise), priceNote: s(r.priceNote),
  hero: hero(r.hero), images: list(r.images, img), featured: Boolean(r.featured), order: n(r.order) ?? 100, status: r.status as Status, seo: seo(r.seo),
});
export const toActivity = (r: Raw): ActivityForm => ({
  ...common(r), category: r.category as Category, layout: (r.layout as Layout) ?? 'river', highlights: strings(r.highlights), facts: list(r.facts, (x) => ({ label: s(x.label), value: s(x.value) })),
  options: list(r.options, (x) => ({ name: s(x.name), detail: s(x.detail), meta: s(x.meta), pricePaise: n(x.pricePaise) })), requirements: strings(r.requirements), location: s(r.location), season: s(r.season), videoUrl: s(r.videoUrl),
  faqs: list(r.faqs, (x) => ({ q: s(x.q), a: s(x.a) })),
});
export const toPackage = (r: Raw): PackageForm => ({ ...common(r), activities: strings(r.activities), groupSize: s(r.groupSize), inclusions: strings(r.inclusions), exclusions: strings(r.exclusions), badge: s(r.badge) });

export const KIND = { activities: { one: 'activity', title: 'Activities' }, packages: { one: 'package', title: 'Packages' } } as const satisfies Record<Kind, object>;
export const slugify = (v: string) => v.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
