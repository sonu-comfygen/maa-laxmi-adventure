import type { Business } from '@/lib/settings';
import { todayIST } from '@/lib/format';
type Row = { slug: string; name: string; hero?: { src: string; position?: string } | null; duration?: string; options?: { name: string; meta: string }[]; activities?: { slug: string }[] };
/** 'Shivpuri to Rishikesh, about 16 km' */
export const optionText = (o: { name: string; meta: string }): string => (o.meta ? `${o.name}, ${o.meta.replace(/^About\b/, 'about')}` : o.name);
const choice = ({ slug, name, hero, duration, options, activities }: Row) => ({ slug, name, options: options?.length ? options.map(optionText) : undefined, parts: activities?.map((a) => a.slug), note: duration || undefined, photo: hero?.src.replace(/\.webp$/, '-640.webp'), position: hero?.position });
/** Plain props for <EnquiryForm>. Full catalogue rows would bloat the page. */
export const formProps = (b: Business, activities: Row[], packages: Row[]) => ({
  activities: activities.map(choice), packages: packages.map(choice), whatsapp: b.whatsapp, phone: b.phone, phoneLabel: b.phoneLabel, today: todayIST(),
});
