import type { Business } from '@/lib/settings';
import { todayIST } from '@/lib/format';
type Row = { slug: string; name: string; hero?: { src: string; position?: string } | null; duration?: string };
const choice = ({ slug, name, hero, duration }: Row) => ({ slug, name, note: duration || undefined, photo: hero?.src.replace(/\.webp$/, '-640.webp'), position: hero?.position });
/** Plain props for <EnquiryForm>. Full catalogue rows would bloat the page. */
export const formProps = (b: Business, activities: Row[], packages: Row[]) => ({
  activities: activities.map(choice), packages: packages.map(choice), whatsapp: b.whatsapp, phone: b.phone, phoneLabel: b.phoneLabel, today: todayIST(),
});
