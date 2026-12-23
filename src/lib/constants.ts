export const CONTENT_STATUS = ['draft', 'published', 'archived'] as const;
export const CATEGORIES = ['water', 'air', 'mountain', 'camping', 'group'] as const;
/** Which visual composition the detail page uses. */
export const LAYOUTS = ['river', 'drop', 'night', 'swing', 'cable', 'paddle'] as const;
export const ENQUIRY_KINDS = ['activity', 'package', 'group', 'general'] as const;
export const ENQUIRY_STATUS = ['new', 'contacted', 'pending', 'confirmed', 'cancelled', 'completed'] as const;
export const TIME_SLOTS = ['any', 'morning', 'midday', 'afternoon'] as const;
export const GALLERY_CATEGORIES = ['rafting', 'adventure', 'camping', 'experiences'] as const;
export const ROLES = ['editor', 'manager', 'admin'] as const;
export const MAX_PARTICIPANTS = 200;

export type Category = (typeof CATEGORIES)[number];
export type Layout = (typeof LAYOUTS)[number];
export type EnquiryKind = (typeof ENQUIRY_KINDS)[number];
export type EnquiryStatus = (typeof ENQUIRY_STATUS)[number];
export type TimeSlot = (typeof TIME_SLOTS)[number];
export type GalleryCategory = (typeof GALLERY_CATEGORIES)[number];
export type Role = (typeof ROLES)[number];

export const CATEGORY_LABEL: Record<Category, string> = { water: 'Water Adventures', air: 'Air Adventures', mountain: 'Mountain Experiences', camping: 'Camping', group: 'Group Experiences' };
export const ENQUIRY_STATUS_LABEL: Record<EnquiryStatus, string> = { new: 'New', contacted: 'Contacted', pending: 'Pending', confirmed: 'Confirmed', cancelled: 'Cancelled', completed: 'Completed' };
export const TIME_LABEL: Record<TimeSlot, string> = { any: 'Any time', morning: 'Morning', midday: 'Midday', afternoon: 'Afternoon' };
export const GALLERY_LABEL: Record<GalleryCategory, string> = { rafting: 'Rafting', adventure: 'Adventure', camping: 'Camping', experiences: 'Experiences' };
