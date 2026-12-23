import type { ActivityView, PackageView, ReviewView } from '@/server/catalog';
import type { Business } from '@/lib/settings';
import type { formProps } from '@/components/site/form-props';

/** What every campaign layout receives. */
export interface CampaignProps {
  a: ActivityView; packages: PackageView[]; reviews: ReviewView[]; related: ActivityView[]; business: Business; form: ReturnType<typeof formProps>;
}
/** The facts from the CMS, completed with place, time and season when no fact says so already. */
export function allFacts(a: ActivityView): { label: string; value: string }[] {
  const has = (r: RegExp) => a.facts.some((f) => r.test(f.label));
  return [
    ...a.facts,
    ...(a.location && !has(/setting|where|location/i) ? [{ label: 'Where', value: a.location }] : []),
    ...(a.duration && !has(/time|duration|stay|on the water/i) ? [{ label: 'Duration', value: a.duration }] : []),
    ...(a.season && !has(/season|months/i) ? [{ label: 'Season', value: a.season }] : []),
  ];
}
export const paragraphs = (s: string): string[] => s.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
/** 'About 16 km' -> 16 */
export const km = (meta: string): number | null => { const m = meta.match(/(\d+(?:\.\d+)?)\s*km/i); return m ? Number(m[1]) : null; };
