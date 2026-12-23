/** Hand-built charts. Hues checked with the dataviz palette validator on white. Text stays in text colours, every chart has a hover and keyboard readout and a table twin. */
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Performance } from '@/server/admin/ops';
import { Panel } from '../ui';

export type Datum = { key: string; label: string; value: number };
const HUE = '#00897b', HUE_WON = '#3b5bb5';

/** `table` holds the same numbers for people who cannot use the drawing. */
export function ChartPanel({ title, sub, head, table: rows, empty, children, className }: { title: string; sub?: ReactNode; head: string[]; table: (string | number)[][]; empty: string; children: ReactNode; className?: string }) {
  const [table, setTable] = useState(false);
  const has = rows.some((r) => r.some((x) => typeof x === 'number' && x !== 0));
  return (
    <Panel title={title} className={className} actions={has && <button type="button" className="min-h-11 text-xs font-semibold text-slate underline-offset-4 hover:text-ink hover:underline" aria-pressed={table} onClick={() => setTable(!table)}>{table ? 'Show chart' : 'Show table'}</button>}>
      {sub && has && <div className="-mt-2 mb-3 text-sm text-slate">{sub}</div>}
      {!has ? <p className="grid min-h-40 place-items-center rounded-lg bg-[#f6f9f9] px-6 text-center text-sm text-slate">{empty}</p> : table ? (
        <div className="max-h-72 overflow-y-auto"><table className="w-full text-sm"><caption className="sr-only">{title}</caption><thead><tr className="border-b border-line text-left text-xs text-slate">{head.map((h, i) => <th key={h} scope="col" className={`py-2 font-semibold ${i ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r[0]} className="border-b border-line/60"><th scope="row" className="py-1.5 text-left font-normal">{r[0]}</th>{r.slice(1).map((x, i) => <td key={i} className="py-1.5 text-right tabular-nums">{x}</td>)}</tr>)}</tbody></table></div>
      ) : children}
    </Panel>
  );
}

function niceTicks(min: number, max: number, whole: boolean): number[] {
  const span = max - min || 1, raw = span / 4, mag = 10 ** Math.floor(Math.log10(raw));
  let step = ([1, 2, 5, 10].find((m) => m * mag >= raw) ?? 10) * mag;
  if (whole) step = Math.max(1, Math.round(step));
  const out: number[] = [];
  for (let v = Math.floor(min / step) * step; v < max + step; v += step) out.push(v);
  return out;
}
/** Column with a rounded data end and a square baseline. Works below zero too. */
function column(x: number, w: number, y0: number, y1: number): string {
  const r = Math.min(4, w / 2, Math.abs(y1 - y0)), s = y1 < y0 ? 1 : -1;
  return `M${x},${y0}V${y1 + s * r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + s * r}V${y0}Z`;
}

export function ColumnChart({ data, format, axis, summary, unit = 1, whole = false }: { data: Datum[]; format: (n: number) => string; axis: (n: number) => string; summary: string; /** Size of one axis unit in data units, e.g. 100 for paise shown as rupees. */ unit?: number; whole?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  const hint = useId();
  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(e!.contentRect.width));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  const H = width > 400 ? 330 : 216, top = 10, bottom = 26, left = 46;
  const ticks = niceTicks(Math.min(0, ...data.map((d) => d.value)) / unit, Math.max(0, ...data.map((d) => d.value)) / unit, whole);
  const lo = ticks[0]! * unit, hi = ticks.at(-1)! * unit;
  const y = (v: number) => top + ((hi - v) / (hi - lo || 1)) * (H - top - bottom);
  const band = Math.max(0, width - left) / data.length;
  const w = Math.max(2, Math.min(24, band - Math.max(2, band * 0.35)));
  const every = Math.max(1, Math.ceil(58 / (band || 1)));
  const cur = at === null ? undefined : data[at];
  const keys = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (step) { e.preventDefault(); setAt((i) => (i === null ? data.length - 1 : Math.min(data.length - 1, Math.max(0, i + step)))); }
    if (e.key === 'Escape') setAt(null);
  };
  return (
    <div ref={box} className="relative" style={{ height: H }}>
      {width > 0 && <svg width={width} height={H} role="img" tabIndex={0} aria-label={summary} aria-describedby={hint} onKeyDown={keys} onFocus={() => setAt((i) => i ?? data.length - 1)} onBlur={() => setAt(null)} onPointerLeave={() => setAt(null)} className="block touch-pan-y">
        {ticks.map((t) => <g key={t}><line x1={left} x2={width} y1={y(t * unit)} y2={y(t * unit)} stroke={t === 0 ? '#aab4b9' : '#e6eaea'} /><text x={left - 8} y={y(t * unit)} dy="0.32em" textAnchor="end" fontSize="11" fill="#55626b" className="tabular-nums">{axis(t)}</text></g>)}
        {data.map((d, i) => {
          const cx = left + band * (i + 0.5);
          return <g key={d.key} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)}>
            <rect x={left + band * i} y={top} width={band} height={H - top - bottom} fill={i === at ? '#eef3f5' : 'transparent'} />
            {d.value !== 0 && <path d={column(cx - w / 2, w, y(0), y(d.value))} fill={HUE} opacity={at === null || i === at ? 1 : 0.55} />}
            {(data.length - 1 - i) % every === 0 && <text x={cx} y={H - 8} textAnchor={cx > width - 20 ? 'end' : 'middle'} dx={cx > width - 20 ? band / 2 : 0} fontSize="11" fill="#55626b">{d.label}</text>}
          </g>;
        })}
      </svg>}
      <span id={hint} className="sr-only">Use the left and right arrow keys to read each value.</span>
      <div aria-live="polite">{cur && at !== null && <div className="pointer-events-none absolute top-0 z-10 rounded-lg bg-teal-deep px-3 py-2 text-xs whitespace-nowrap text-white shadow-lift" style={{ left: Math.min(Math.max(left + band * (at + 0.5), 70), width - 60), transform: 'translateX(-50%)' }}><strong className="block text-sm">{format(cur.value)}</strong><span className="text-white/75">{cur.label}</span></div>}</div>
    </div>
  );
}

/** Two bars per row on one scale: everything asked for, and what was agreed. */
export function PairBars({ rows, href }: { rows: Performance[]; href: (r: Performance) => string }) {
  const max = Math.max(...rows.map((r) => r.enquiries), 1);
  const bar = (value: number, hue: string) => <span className="flex h-3 items-center gap-2"><span className="block h-2.5 rounded-r" style={{ width: `calc((100% - 2.5rem) * ${value / max})`, minWidth: value ? 3 : 0, background: hue }} /><span className="text-xs font-semibold tabular-nums">{value}</span></span>;
  return (
    <>
      <ul aria-hidden className="mb-2 flex gap-5 text-xs text-slate"><li className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm" style={{ background: HUE }} />Enquiries</li><li className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm" style={{ background: HUE_WON }} />Confirmed</li></ul>
      <ul className="-mx-2">
        {rows.map((r) => <li key={r.slug}><a href={href(r)} title={`${r.name}: ${r.enquiries} enquiries, ${r.confirmed} confirmed (${Math.round((r.confirmed / r.enquiries) * 100)}%)`} aria-label={`${r.name}: ${r.enquiries} enquiries, ${r.confirmed} confirmed`} className="grid gap-x-4 gap-y-1.5 rounded-lg px-2 py-2.5 hover:bg-[#eef3f5] sm:grid-cols-[9.5rem_1fr] sm:items-center">
          <span className="min-w-0 text-sm leading-tight font-medium">{r.name}</span><span className="block space-y-0.5">{bar(r.enquiries, HUE)}{bar(r.confirmed, HUE_WON)}</span></a></li>)}
      </ul>
    </>
  );
}
