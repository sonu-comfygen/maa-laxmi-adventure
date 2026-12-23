import { z } from 'zod';
/** Settings documents edited in the admin CMS. Defaults are facts seen on the Google Business Profile (22 Dec 2026) or neutral copy. Never put unverified claims here. */
const link = z.string().trim().max(500).refine((v) => v === '' || /^(https?:\/\/|\/(?!\/))/.test(v), 'Use an https link or a path starting with /');
const photo = z.string().max(300);
export const businessSchema = z.object({
  name: z.string().min(1).max(80), tagline: z.string().max(160), intro: z.string().max(600),
  phone: z.string().regex(/^\+\d{8,15}$/, 'Start with + and the country code'), phoneLabel: z.string().max(30), whatsapp: z.string().regex(/^\d{10,15}$/, 'Digits only, with the country code'),
  email: z.union([z.literal(''), z.email()]), address: z.string().max(300), locality: z.string().max(80), region: z.string().max(80), postalCode: z.string().max(12), hours: z.string().max(80),
  lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), plusCode: z.string().max(60), mapsUrl: link,
  social: z.object({ instagram: link, facebook: link, youtube: link }),
  /** Shown as "4.5 on Google". 0 hides it. asOf is printed next to it. */
  googleRating: z.object({ value: z.number().min(0).max(5), asOf: z.string().max(40) }),
});
export const homeSchema = z.object({
  hero: z.object({ eyebrow: z.string().max(80), line1: z.string().max(40), line2: z.string().max(40), script: z.string().max(40), text: z.string().max(400), image: photo, imageMobile: photo, storyVideoUrl: link }),
  campaign: z.object({ line1: z.string().max(60), line2: z.string().max(60), text: z.string().max(300), image: photo }),
  rishikesh: z.object({ line1: z.string().max(80), line2: z.string().max(80), text: z.string().max(600), image: photo }),
  cta: z.object({ line1: z.string().max(60), line2: z.string().max(60), script: z.string().max(40), text: z.string().max(300), image: photo }),
  why: z.array(z.object({ title: z.string().max(60), text: z.string().max(240) })).max(8),
  sections: z.object({ categories: z.boolean(), activities: z.boolean(), campaign: z.boolean(), packages: z.boolean(), rishikesh: z.boolean(), why: z.boolean(), gallery: z.boolean(), reviews: z.boolean(), how: z.boolean(), faqs: z.boolean() }),
});
export const faqsSchema = z.array(z.object({ q: z.string().min(1).max(300), a: z.string().min(1).max(3000) })).max(60);
/** Per-path overrides, e.g. { "/activities": { title, description } } */
export const seoSettingsSchema = z.object({ defaultDescription: z.string().max(320), pages: z.record(z.string(), z.object({ title: z.string().max(120), description: z.string().max(320) })) });

export type Business = z.infer<typeof businessSchema>;
export type HomeContent = z.infer<typeof homeSchema>;
export type Faqs = z.infer<typeof faqsSchema>;
export type SeoSettings = z.infer<typeof seoSettingsSchema>;
export type SettingsMap = { business: Business; home: HomeContent; faqs: Faqs; seo: SeoSettings };
export const settingSchemas = { business: businessSchema, home: homeSchema, faqs: faqsSchema, seo: seoSettingsSchema } as const;

export const settingDefaults: SettingsMap = {
  business: {
    name: 'Maa Laxmi Adventure', tagline: 'Adventure activities in Rishikesh',
    intro: 'River rafting, bungee jumping, giant swing, zipline and camping in Rishikesh, arranged from our desk on the Badrinath highway.',
    phone: '+919870843577', phoneLabel: '+91 98708 43577', whatsapp: '919870843577', email: '',
    address: 'NH 7, Ganga Vatika, Rishikesh, Uttarakhand 249137', locality: 'Rishikesh', region: 'Uttarakhand', postalCode: '249137', hours: 'Open 24 hours',
    lat: 30.1210421, lng: 78.3083297, plusCode: '48C5+C8 Rishikesh, Uttarakhand', mapsUrl: 'https://share.google/k08v5IXnEJhspBRNH',
    social: { instagram: '', facebook: '', youtube: '' },
    googleRating: { value: 4.5, asOf: 'December 2026' },
  },
  home: {
    hero: { eyebrow: 'Adventure in Rishikesh', line1: 'Feel the Rush.', line2: 'Live the', script: 'Adventure.', text: 'Discover unforgettable adventure experiences in Rishikesh. From thrilling river experiences to exciting outdoor activities, create memories that last forever.', image: '/images/hero.webp', imageMobile: '/images/hero-mobile.webp', storyVideoUrl: '' },
    campaign: { line1: 'Break the routine.', line2: 'Chase the thrill.', text: 'One river, five ways to lose track of time. Pick a day and we will help you plan it.', image: '/images/campaign.webp' },
    rishikesh: { line1: 'More than an adventure.', line2: 'It’s a Rishikesh experience.', text: 'The Ganga leaves the mountains here. Mornings start on the water, afternoons on a forest road, and evenings end with lamps on the ghats.', image: '/images/river.webp' },
    cta: { line1: 'Your next great story', line2: 'starts', script: 'here.', text: 'Tell us what you want to try and when. We reply with availability and the price before you decide.', image: '/images/cta.webp' },
    why: [
      { title: 'Local to Rishikesh', text: 'Our desk is on NH 7 at Ganga Vatika, close to the river road.' },
      { title: 'One conversation', text: 'Plan several activities, a camp stay or a whole group in the same chat.' },
      { title: 'Clear before you pay', text: 'You get the price, the timing and what is included before you decide.' },
      { title: 'Easy to reach', text: 'Call or message us on WhatsApp. No account and no app needed.' },
    ],
    sections: { categories: true, activities: true, campaign: true, packages: true, rishikesh: true, why: true, gallery: true, reviews: true, how: true, faqs: true },
  },
  faqs: [
    { q: 'How do I book an adventure activity in Rishikesh?', a: 'Choose an activity, pick a date and send the enquiry form or a WhatsApp message. We reply with availability and the price. Your place is booked only after we confirm it with you.' },
    { q: 'When is river rafting open in Rishikesh?', a: 'Rafting on the Ganga usually runs from late September to the end of June. It closes during the monsoon, when the river is high. Exact dates depend on the river and on local authorities, so ask us before you travel.' },
    { q: 'Do I need to know how to swim to go rafting?', a: 'Many first-time rafters cannot swim, and life jackets are worn on the river. Tell us before the day so we can suggest a gentler stretch.' },
    { q: 'What does it cost?', a: 'Prices depend on the activity, the date and the size of your group. Send an enquiry or call us and we will share the current price.' },
    { q: 'Can you plan a trip for a group or a company?', a: 'Yes. Use the Group / Corporate tab in the booking panel and tell us how many people are coming and what they would like to try.' },
  ],
  seo: { defaultDescription: 'Adventure activities in Rishikesh: river rafting, bungee jumping, giant swing, zipline and riverside camping. Ask Maa Laxmi Adventure for dates and prices.', pages: {} },
};
