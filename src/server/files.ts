/** The site without a database: content comes from scripts/data. Rows pass through the same Mongoose models, so defaults and shapes are identical. Nothing here opens a connection. */
import { activityRows } from '../../scripts/data/activities';
import { galleryRows } from '../../scripts/data/gallery';
import { packageRows } from '../../scripts/data/packages';
import { settingDefaults, type SettingsMap } from '@/lib/settings';
import { Activity, GalleryItem, Package, type ActivityRow, type GalleryRow, type PackageRow } from './models';

const FIXED = new Date('2026-12-22T00:00:00Z');
const hydrate = <T>(M: unknown, doc: object): T => new (M as { new (doc: object): { toObject(): unknown } })({ createdAt: FIXED, updatedAt: FIXED, ...doc }).toObject() as T;
const load = () => ({
  activities: activityRows.filter((a) => a.status === 'published').map((a) => hydrate<ActivityRow>(Activity, a)).sort((a, b) => a.order - b.order),
  packages: packageRows.filter((p) => p.status === 'published').map((p) => hydrate<PackageRow>(Package, p)).sort((a, b) => a.order - b.order),
  gallery: galleryRows.map((g) => hydrate<GalleryRow>(GalleryItem, g)),
});
let cache: ReturnType<typeof load> | undefined;
export const fileRows = () => (cache ??= load());
export const fileSettings: SettingsMap = settingDefaults;
