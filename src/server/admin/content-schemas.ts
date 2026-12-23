/** Input schemas for the content admin. Every object is strict: a field that is not listed here cannot be written. */
import { z } from 'zod';
import { CATEGORIES, CONTENT_STATUS, GALLERY_CATEGORIES, LAYOUTS } from '@/lib/constants';

const text = (max: number) => z.string({ error: 'Enter text' }).trim().max(max, `Keep this under ${max} characters`);
const required = (max: number, message: string) => text(max).min(1, message);
export const objectId = z.string().regex(/^[a-f0-9]{24}$/, 'Choose an item from the list');
export const slug = z.string().trim().min(2, 'Enter a web address').max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single hyphens');
/** Only photos this site serves. Outside links could change or disappear. */
export const imageSrc = z.string().trim().max(300).regex(/^\/(images|uploads)\/[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*\.(webp|jpe?g|png|avif)$/, 'Upload a photo or choose one from the library');
const link = z.string().trim().max(500).regex(/^(https?:\/\/\S+)?$/, 'Use a full link starting with https://');
/** An uploaded clip, or a link to one. */
export const videoUrl = z.string().trim().max(500).regex(/^(https:\/\/\S+|\/(images|videos|uploads)\/[A-Za-z0-9_/-]+\.(mp4|webm))?$/, 'Upload a clip, or use a link starting with https://');
/** updatedAt of the copy the editor loaded. A mismatch means somebody else saved in between. */
export const version = z.iso.datetime({ message: 'Reload the page and try again' });
const lines = (max: number, len = 400) => z.array(required(len, 'Fill this in or remove the line')).max(max, `Up to ${max} lines`);

export const image = z.strictObject({
  src: imageSrc, alt: required(250, 'Describe the photo for people who cannot see it'),
  /** CSS object-position. */ position: text(40).regex(/^((left|center|right|top|bottom|\d{1,3}(\.\d+)?%)(\s+(left|center|right|top|bottom|\d{1,3}(\.\d+)?%))?)?$/, 'Use two percentages, for example 50% 30%').optional(),
  credit: text(160).optional(), creditUrl: link.optional(),
});
const hero = image.nullable();
const images = z.array(image).max(30, 'Up to 30 photos');
const seo = z.strictObject({ title: text(120).optional(), description: text(320).optional(), ogImage: z.union([z.literal(''), imageSrc]).optional(), noindex: z.boolean().optional() });
const faqs = z.array(z.strictObject({ q: required(300, 'Enter the question'), a: required(3000, 'Enter the answer') })).max(40);
const order = z.number({ error: 'Enter a number' }).int('Use a whole number').min(0).max(100000);
const status = z.enum(CONTENT_STATUS);
const pricePaise = z.number({ error: 'Enter a price' }).int('Use at most two decimals').min(100, 'Enter a price of at least 1 rupee').max(100_000_000, 'That price looks too high').nullable();
const name = required(120, 'Enter a name').min(2, 'Enter a name');

export const activityFields = z.strictObject({
  slug, name, category: z.enum(CATEGORIES, { error: 'Choose a category' }), layout: z.enum(LAYOUTS), tagline: text(160), summary: text(320), description: text(8000), highlights: lines(20),
  facts: z.array(z.strictObject({ label: required(60, 'Name this fact'), value: required(160, 'Enter the fact') })).max(16),
  options: z.array(z.strictObject({ name: required(120, 'Name this option'), detail: text(400), meta: text(80), pricePaise })).max(20),
  requirements: lines(20), location: text(160), duration: text(80), season: text(160), pricePaise, priceNote: text(200), hero, images, videoUrl, faqs, featured: z.boolean(), order, status, seo,
});
export const packageFields = z.strictObject({
  slug, name, tagline: text(160), summary: text(320), description: text(8000), activities: z.array(slug).max(20).transform((l) => [...new Set(l)]),
  duration: text(80), groupSize: text(80), inclusions: lines(40), exclusions: lines(40), pricePaise, priceNote: text(200), hero, images, badge: text(24), featured: z.boolean(), order, status, seo,
});
export const reviewFields = z.strictObject({
  name: required(100, 'Enter the reviewer name'), activity: z.union([z.literal(''), slug]), rating: z.number({ error: 'Choose a rating' }).int().min(1, 'Choose a rating').max(5),
  text: required(3000, 'Enter the review text').min(10, 'Enter the full review text'), source: required(80, 'Say where the review was written, for example Google'), sourceUrl: link,
  date: z.union([z.literal(''), z.string().regex(/^\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?$/, 'Use a real date')]), photo: hero, status: z.enum(['pending', 'published', 'hidden']),
});
export const galleryFields = z.strictObject({ image, videoUrl, category: z.enum(GALLERY_CATEGORIES), order, published: z.boolean() });
