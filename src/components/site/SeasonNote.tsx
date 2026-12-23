import { CloudRain } from 'lucide-react';
import { seasonAdvice } from '@/lib/seasons';
/** Advice under the date. The live region is always there, so a screen reader hears the line when it appears. */
export function SeasonNote({ slugs, date, camping, className }: { slugs: string[]; date?: string; /** Camping is published, so it can be linked. */ camping: boolean; className: string }) {
  const advice = seasonAdvice(slugs, date);
  return <div role="status">{advice && <p className={className}><CloudRain size={18} strokeWidth={1.9} aria-hidden /><span>{advice.text}{advice.camping && camping ? <>, or <a href="/activities/camping">see camping</a></> : null}.</span></p>}</div>;
}
