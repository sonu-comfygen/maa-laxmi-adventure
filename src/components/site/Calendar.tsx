/** One month at a time, with full arrow-key support. Used by the home panel and the enquiry form. */
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { day } from '@/lib/format';
import './calendar.css';

const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
export const shift = (v: string, days: number) => { const [y, m, d] = v.split('-').map(Number); return iso(y!, m! - 1, d! + days); };
const shiftMonth = (v: string, n: number) => { const [y, m, d] = v.split('-').map(Number); const last = new Date(Date.UTC(y!, m! + n, 0)).getUTCDate(); return iso(y!, m! - 1 + n, Math.min(d!, last)); };

/** Shortcuts for the dates people ask for most. `today` is the date in India. */
export function quickDays(today: string): { label: string; date: string }[] {
  const wd = new Date(`${today}T00:00:00Z`).getUTCDay(), toSat = (6 - wd + 7) % 7 || 7;
  const tomorrow = shift(today, 1), sat = shift(today, toSat);
  return [{ label: 'Tomorrow', date: tomorrow }, ...(sat === tomorrow ? [] : [{ label: 'Saturday', date: sat }]), { label: 'Sunday', date: shift(sat, 1) }];
}

export function Calendar({ value, onChange, today, autoFocus = false }: { value: string; onChange: (v: string) => void; today: string; autoFocus?: boolean }) {
  const [cursor, setCursor] = useState(value || today);
  const grid = useRef<HTMLDivElement>(null), byKey = useRef(autoFocus);
  const max = shift(shiftMonth(today, 24), -1);
  const [y, m] = cursor.split('-').map(Number) as [number, number];
  const first = iso(y, m - 1, 1), lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7, count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  useEffect(() => { if (byKey.current) { byKey.current = false; grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true }); } }, [cursor]);
  const clamp = (v: string) => (v < today ? today : v > max ? max : v);
  const keys = (e: KeyboardEvent) => {
    const wd = (new Date(`${cursor}T00:00:00Z`).getUTCDay() + 6) % 7;
    const to = { ArrowLeft: () => shift(cursor, -1), ArrowRight: () => shift(cursor, 1), ArrowUp: () => shift(cursor, -7), ArrowDown: () => shift(cursor, 7), PageUp: () => shiftMonth(cursor, -1), PageDown: () => shiftMonth(cursor, 1), Home: () => shift(cursor, -wd), End: () => shift(cursor, 6 - wd) }[e.key];
    if (to) { e.preventDefault(); byKey.current = true; setCursor(clamp(to())); }
  };
  const cells = [...Array<null>(lead).fill(null), ...Array.from({ length: count }, (_, i) => iso(y, m - 1, i + 1))];
  while (cells.length % 7) cells.push(null);
  return (
    <div className="cal">
      <div className="nav">
        <button type="button" aria-label="Previous month" disabled={first <= today} onClick={() => setCursor(clamp(shiftMonth(cursor, -1)))}><ChevronLeft size={20} aria-hidden /></button>
        <b aria-live="polite">{day(first, { month: 'long', year: 'numeric' })}</b>
        <button type="button" aria-label="Next month" disabled={shiftMonth(first, 1) > max} onClick={() => setCursor(clamp(shiftMonth(cursor, 1)))}><ChevronRight size={20} aria-hidden /></button>
      </div>
      <div ref={grid} role="grid" aria-label={day(first, { month: 'long', year: 'numeric' })} onKeyDown={keys}>
        <div role="row" className="wk">{['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d) => <span role="columnheader" key={d} aria-label={d}>{d.slice(0, 2)}</span>)}</div>
        {Array.from({ length: cells.length / 7 }, (_, r) => (
          <div role="row" key={r}>{cells.slice(r * 7, r * 7 + 7).map((c, i) => (c ? (
            <span role="gridcell" key={c} aria-selected={c === value}><button type="button" tabIndex={c === cursor ? 0 : -1} disabled={c < today || c > max} aria-label={day(c, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} aria-current={c === today ? 'date' : undefined} className={c === value ? 'sel' : ''} onClick={() => onChange(c)}>{Number(c.slice(8))}</button></span>
          ) : <span role="gridcell" key={`x${i}`} />))}</div>
        ))}
      </div>
    </div>
  );
}
