import type { Category, GalleryCategory, Layout } from '../../src/lib/constants';
export type Img = { src: string; alt: string; position?: string; credit?: string; creditUrl?: string };
export type ActivitySeed = {
  slug: string; name: string; category: Category; layout: Layout; tagline: string; summary: string; description: string; highlights: string[];
  facts: { label: string; value: string }[]; options?: { name: string; detail: string; meta: string }[]; requirements: string[]; location: string; duration: string; season: string;
  hero: Img; images: Img[]; faqs: { q: string; a: string }[]; featured: boolean; order: number; status: 'published' | 'draft'; seo: { title: string; description: string };
};
export type PackageSeed = { slug: string; name: string; tagline: string; summary: string; description: string; activities: string[]; duration: string; inclusions: string[]; hero: Img; images: Img[]; badge: string; featured: boolean; order: number; status: 'published' | 'draft'; seo: { title: string; description: string } };
export type GallerySeed = { image: Img; category: GalleryCategory; order: number; published: true };
