/** Every collection in one place. Money is an integer number of paise. Calendar dates are 'YYYY-MM-DD' strings. */
import mongoose, { Schema, type InferSchemaType, type Model, type Types } from 'mongoose';
import { CATEGORIES, CONTENT_STATUS, ENQUIRY_KINDS, ENQUIRY_STATUS, GALLERY_CATEGORIES, LAYOUTS, ROLES, TIME_SLOTS } from '@/lib/constants';

const opts = { timestamps: true } as const;
const imageSchema = new Schema({ src: { type: String, required: true }, alt: { type: String, default: '' }, position: String, credit: String, creditUrl: String }, { _id: false });
const seoSchema = new Schema({ title: String, description: String, ogImage: String, noindex: { type: Boolean, default: false } }, { _id: false });
const faqSchema = new Schema({ q: { type: String, required: true }, a: { type: String, required: true } }, { _id: false });
const factSchema = new Schema({ label: { type: String, required: true }, value: { type: String, required: true } }, { _id: false });
/** Named options inside an activity, for example the river stretches of rafting. */
const optionSchema = new Schema({ name: { type: String, required: true }, detail: { type: String, default: '' }, meta: { type: String, default: '' }, pricePaise: { type: Number, default: null } }, { _id: false });

const activitySchema = new Schema({
  slug: { type: String, required: true, unique: true }, name: { type: String, required: true },
  category: { type: String, enum: CATEGORIES, required: true }, layout: { type: String, enum: LAYOUTS, default: 'river' },
  tagline: { type: String, default: '' }, summary: { type: String, default: '' }, description: { type: String, default: '' },
  highlights: [String], facts: [factSchema], options: [optionSchema], requirements: [String],
  location: { type: String, default: '' }, duration: { type: String, default: '' }, season: { type: String, default: '' },
  pricePaise: { type: Number, default: null }, priceNote: { type: String, default: '' },
  hero: { type: imageSchema, default: null }, images: [imageSchema], videoUrl: { type: String, default: '' }, faqs: [faqSchema],
  featured: { type: Boolean, default: false }, order: { type: Number, default: 0 }, status: { type: String, enum: CONTENT_STATUS, default: 'draft' }, seo: { type: seoSchema, default: () => ({}) },
}, opts);

const packageSchema = new Schema({
  slug: { type: String, required: true, unique: true }, name: { type: String, required: true },
  tagline: { type: String, default: '' }, summary: { type: String, default: '' }, description: { type: String, default: '' },
  /** Activity slugs. */ activities: [String],
  duration: { type: String, default: '' }, groupSize: { type: String, default: '' }, inclusions: [String], exclusions: [String],
  pricePaise: { type: Number, default: null }, priceNote: { type: String, default: '' },
  hero: { type: imageSchema, default: null }, images: [imageSchema], badge: { type: String, default: '' },
  featured: { type: Boolean, default: false }, order: { type: Number, default: 0 }, status: { type: String, enum: CONTENT_STATUS, default: 'draft' }, seo: { type: seoSchema, default: () => ({}) },
}, opts);

const reviewSchema = new Schema({
  name: { type: String, required: true }, /** Activity slug or ''. */ activity: { type: String, default: '' },
  rating: { type: Number, required: true, min: 1, max: 5 }, text: { type: String, required: true },
  /** Where it was written, e.g. "Google". */ source: { type: String, required: true }, sourceUrl: { type: String, default: '' }, date: { type: String, default: '' },
  photo: { type: imageSchema, default: null }, status: { type: String, enum: ['pending', 'published', 'hidden'], default: 'pending' },
}, opts);

const gallerySchema = new Schema({
  image: { type: imageSchema, required: true }, /** Set for clips; image is then the poster. */ videoUrl: { type: String, default: '' },
  category: { type: String, enum: GALLERY_CATEGORIES, required: true }, order: { type: Number, default: 0 }, published: { type: Boolean, default: true },
}, opts);

const enquirySchema = new Schema({
  /** Short human reference, e.g. ML-7K2QF9. */ reference: { type: String, required: true, unique: true },
  kind: { type: String, enum: ENQUIRY_KINDS, required: true },
  name: { type: String, required: true }, phone: { type: String, required: true, index: true }, email: { type: String, default: '' }, company: { type: String, default: '' },
  activitySlug: { type: String, default: '' }, activityName: { type: String, default: '' }, packageSlug: { type: String, default: '' }, packageName: { type: String, default: '' },
  preferredDate: { type: String, default: '' }, preferredTime: { type: String, enum: TIME_SLOTS, default: 'any' }, participants: { type: Number, default: 1, min: 1 },
  message: { type: String, default: '' }, status: { type: String, enum: ENQUIRY_STATUS, default: 'new', index: true },
  notes: [new Schema({ text: { type: String, required: true }, by: String, at: { type: Date, default: Date.now } })],
  history: [new Schema({ from: String, to: String, by: String, at: { type: Date, default: Date.now } }, { _id: false })],
  notified: { type: String, enum: ['', 'sent', 'skipped', 'failed'], default: '' }, page: { type: String, default: '' },
}, opts);
enquirySchema.index({ createdAt: -1 });

const userSchema = new Schema({
  name: { type: String, required: true }, email: { type: String, required: true, unique: true, lowercase: true, trim: true }, phone: { type: String, default: '' },
  passwordHash: { type: String, required: true, select: false }, role: { type: String, enum: ROLES, default: 'editor' }, active: { type: Boolean, default: true }, lastLoginAt: Date,
}, opts);
const sessionSchema = new Schema({ tokenHash: { type: String, required: true, unique: true }, user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true }, expiresAt: { type: Date, required: true, expires: 0 }, userAgent: String }, opts);
const settingSchema = new Schema({ key: { type: String, required: true, unique: true }, value: { type: Schema.Types.Mixed, required: true } }, { ...opts, minimize: false });
const auditSchema = new Schema({ actor: String, actorId: String, action: { type: String, required: true }, entity: String, entityId: String, detail: Schema.Types.Mixed, ip: String }, opts);
auditSchema.index({ createdAt: -1 });
const rateSchema = new Schema({ key: { type: String, required: true, unique: true }, count: { type: Number, default: 0 }, expiresAt: { type: Date, required: true, expires: 0 } });

type Row<S extends Schema> = InferSchemaType<S> & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date };
export type ActivityRow = Row<typeof activitySchema>;
export type PackageRow = Row<typeof packageSchema>;
export type ReviewRow = Row<typeof reviewSchema>;
export type GalleryRow = Row<typeof gallerySchema>;
export type EnquiryRow = Row<typeof enquirySchema>;
export type UserRow = Row<typeof userSchema>;

/** Reuses a compiled model: dev reloads run this file again. */
const model = <S extends Schema>(name: string, schema: S): Model<InferSchemaType<S>> => (mongoose.models[name] as Model<InferSchemaType<S>>) ?? mongoose.model<InferSchemaType<S>>(name, schema as never);
export const Activity = model('Activity', activitySchema);
export const Package = model('Package', packageSchema);
export const Review = model('Review', reviewSchema);
export const GalleryItem = model('GalleryItem', gallerySchema);
export const Enquiry = model('Enquiry', enquirySchema);
export const User = model('User', userSchema);
export const Session = model('Session', sessionSchema);
export const Setting = model('Setting', settingSchema);
export const AuditLog = model('AuditLog', auditSchema);
export const RateLimit = model('RateLimit', rateSchema);
