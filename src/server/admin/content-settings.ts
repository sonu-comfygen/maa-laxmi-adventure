import { z } from 'zod';
import { connect } from '@/server/db';
import { Setting } from '@/server/models';
import { getSetting, saveSetting } from '@/server/settings';
import { businessSchema, faqsSchema, homeSchema, seoSettingsSchema, settingDefaults, type SettingsMap } from '@/lib/settings';
import type { Permission } from '@/server/auth';
import { conflict } from './content';
import { imageSrc, videoUrl } from './content-schemas';

export type SettingKey = keyof SettingsMap;
/** The whitelist: a key that is not here does not exist as far as the API is concerned. */
export const SETTING_PERMISSION: Record<SettingKey, Permission> = { home: 'content.write', faqs: 'content.write', seo: 'content.write', business: 'settings.write' };
export const isSettingKey = (k: unknown): k is SettingKey => typeof k === 'string' && Object.hasOwn(SETTING_PERMISSION, k);

/** Extra checks for the admin form, on top of the shared schemas. */
const strictSchemas = {
  business: businessSchema.strict(),
  home: homeSchema.strict().superRefine((v, c) => {
    const photos = { 'hero.image': v.hero.image, 'hero.imageMobile': v.hero.imageMobile, 'campaign.image': v.campaign.image, 'rishikesh.image': v.rishikesh.image, 'cta.image': v.cta.image };
    for (const [k, src] of Object.entries(photos)) if (!imageSrc.safeParse(src).success) c.addIssue({ code: 'custom', path: k.split('.'), message: 'Upload a photo or choose one from the library' });
    const clip = videoUrl.safeParse(v.hero.storyVideoUrl);
    if (!clip.success) c.addIssue({ code: 'custom', path: ['hero', 'storyVideoUrl'], message: clip.error.issues[0]!.message });
    v.why.forEach((w, i) => { if (!w.title.trim()) c.addIssue({ code: 'custom', path: ['why', i, 'title'], message: 'Enter a title or remove this point' }); });
  }),
  faqs: faqsSchema,
  seo: seoSettingsSchema.strict().superRefine((v, c) => { for (const p of Object.keys(v.pages)) if (!/^\/([a-z0-9-]+(\/[a-z0-9-]+)*)?$/.test(p) || p.length > 200) c.addIssue({ code: 'custom', path: ['pages', p], message: 'Use a page address such as /activities' }); }),
} satisfies Record<SettingKey, z.ZodType>;

/** version is null until the setting has been saved for the first time. */
export async function readForEdit<K extends SettingKey>(key: K): Promise<{ value: SettingsMap[K]; version: string | null }> {
  await connect();
  const row = await Setting.findOne({ key }).select('updatedAt').lean();
  return { value: await getSetting(key), version: row ? new Date(row.updatedAt).toISOString() : null };
}
export async function saveVersioned<K extends SettingKey>(key: K, value: unknown, seen: string | null) {
  strictSchemas[key].parse(value);
  await connect();
  // Claim the version first with one atomic write, so of two simultaneous saves only one goes through.
  if (seen === null) await Setting.create({ key, value: settingDefaults[key] }).catch((e: { code?: number }) => { throw e.code === 11000 ? conflict() : e; });
  else if (!(await Setting.findOneAndUpdate({ key, updatedAt: new Date(seen) }, { $set: { key } }))) throw conflict();
  await saveSetting(key, value);
  return readForEdit(key);
}
