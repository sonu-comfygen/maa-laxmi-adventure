import { MessageCircle, Phone } from 'lucide-react';
import type { ReactNode } from 'react';
import { intlDigits } from '@/lib/admin-schemas';
import { day } from '@/lib/format';
import type { EnquiryView } from '@/server/admin/ops';

/** `text` starts the WhatsApp message. */
export function ContactLinks({ phone, name, text = '', compact = false }: { phone: string; name: string; text?: string; compact?: boolean }) {
  const cls = compact ? 'aicon' : 'abtn', to = intlDigits(phone);
  return <div className={`flex gap-2 print:hidden ${compact ? '' : 'flex-wrap'}`}>
    <a className={cls} href={`tel:+${to}`} aria-label={`Call ${name}`}><Phone size={16} aria-hidden />{!compact && 'Call'}</a>
    <a className={cls} href={`https://wa.me/${to}${text ? `?text=${encodeURIComponent(text)}` : ''}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${name}`}><MessageCircle size={16} aria-hidden />{!compact && 'WhatsApp'}</a>
  </div>;
}
export function Facts({ items, className = 'sm:grid-cols-2' }: { items: [string, ReactNode][]; className?: string }) {
  return <dl className={`grid gap-x-6 gap-y-3 text-sm ${className}`}>{items.filter(([, v]) => v !== '' && v !== null && v !== undefined).map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-xs text-slate">{k}</dt><dd className="mt-0.5 font-medium [overflow-wrap:anywhere]">{v}</dd></div>)}</dl>;
}
export const Filters = ({ children }: { children: ReactNode }) => <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-end [&>:not(select)]:col-span-2 [&>select:nth-of-type(3)]:col-span-2">{children}</div>;
export const DateRange = ({ from, to, onChange, label }: { from: string; to: string; label: string; onChange: (p: { from?: string; to?: string }) => void }) => (
  <fieldset className="flex min-w-0 items-center gap-2"><legend className="sr-only">{label}</legend>
    <input type="date" aria-label={`${label} from`} className="afield min-w-0 flex-1 px-2 sm:w-38 sm:flex-none sm:px-3" value={from} max={to || undefined} onChange={(e) => onChange({ from: e.target.value })} /><span className="text-sm text-slate">to</span>
    <input type="date" aria-label={`${label} to`} className="afield min-w-0 flex-1 px-2 sm:w-38 sm:flex-none sm:px-3" value={to} min={from || undefined} onChange={(e) => onChange({ to: e.target.value })} />
  </fieldset>
);
export const query = (o: Record<string, string | number>): string => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '').map(([k, v]) => [k, String(v)])).toString();

/** First line of a reply. Says nothing about availability: that is for the person to add. */
export const replyText = (e: EnquiryView): string => `Hello ${e.name}, this is Maa Laxmi Adventure. Thank you for your enquiry ${e.reference}${e.activity.name || e.package.name ? ` about ${e.about}` : ''}${e.preferredDate ? ` for ${day(e.preferredDate)}` : ''}.`;
