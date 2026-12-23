/** The river year, month by month. Shared by the calendar on /experiences and the date advice in the forms. Usual pattern only: the river and the authorities decide each year. */
import { day } from './format';
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;
export type Tone = 'go' | 'ok' | 'no';
export type Span = [months: number, label: string, tone: Tone];
/** Spans run from January and add up to 12 months. */
export const SEASONS = {
  rafting: { name: 'Rafting', spans: [[6, 'Usually open', 'go'], [2, 'Closed, monsoon', 'no'], [1, 'Opens late', 'ok'], [3, 'Usually open', 'go']] },
  camping: { name: 'Camping', spans: [[4, 'Best months', 'go'], [2, 'Hot days', 'ok'], [3, 'Rain', 'no'], [3, 'Best months', 'go']] },
  nights: { name: 'Nights', spans: [[2, 'Cold', 'no'], [2, 'Mild', 'go'], [5, 'Warm', 'ok'], [1, 'Mild', 'go'], [2, 'Cold', 'no']] },
} satisfies Record<string, { name: string; spans: Span[] }>;
/** The span a month (0 to 11) falls in. */
export const spanAt = (spans: Span[], month: number): Span => { let n = 0; for (const s of spans) { n += s[0]; if (month < n) return s; } return spans[0]!; };

const CAMP_BEST = 'October to April is best for camping.';
/** One calm line when a date falls outside the usual season, or null. Activities without month data never get one. It advises and never blocks. */
export function seasonAdvice(slugs: string[], date: string | undefined): { text: string; camping: boolean } | null {
  if (!date) return null;
  const month = Number(date.slice(5, 7)) - 1, raft = spanAt(SEASONS.rafting.spans, month)[2], camp = spanAt(SEASONS.camping.spans, month)[2];
  if (slugs.includes('river-rafting') && raft !== 'go') return raft === 'no'
    ? { text: slugs.length > 1 ? 'Rafting is usually closed for the monsoon. Ask us about your date' : 'Usually closed for the monsoon. Ask us', camping: slugs.length === 1 }
    : { text: 'Rafting usually opens again late in September. Ask us for the current dates', camping: false };
  if (slugs.includes('camping') && camp !== 'go') return { text: `${day(date, { month: 'long' })} usually brings ${camp === 'no' ? 'rain' : 'hot days'}. ${CAMP_BEST.slice(0, -1)}`, camping: false };
  return null;
}
