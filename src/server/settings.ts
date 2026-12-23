import { connect } from './db';
import { env } from './env';
import { fileSettings } from './files';
import { Setting } from './models';
import { settingDefaults, settingSchemas, type SettingsMap } from '@/lib/settings';

export async function getSetting<K extends keyof SettingsMap>(key: K): Promise<SettingsMap[K]> {
  if (!env.hasDb) return fileSettings[key];
  await connect();
  const row = await Setting.findOne({ key }).lean();
  if (!row) return settingDefaults[key];
  const parsed = settingSchemas[key].safeParse(row.value);
  if (!parsed.success) { console.error(`Setting "${key}" is invalid, using defaults`, parsed.error.issues); return settingDefaults[key]; }
  return parsed.data as SettingsMap[K];
}

/** Validates, then saves. Throws ZodError on bad input. */
export async function saveSetting<K extends keyof SettingsMap>(key: K, value: unknown): Promise<SettingsMap[K]> {
  await connect();
  const parsed = settingSchemas[key].parse(value) as SettingsMap[K];
  await Setting.updateOne({ key }, { $set: { value: parsed } }, { upsert: true });
  return parsed;
}
