/**
 * Shared admin kit. List endpoints answer `ListResponse<T>`: { items, total, page, pageSize }.
 *
 *   const list = useList<Row>(`/api/admin/activities?q=${q}&page=${page}`);
 *   <DataTable caption="Activities" columns={cols} list={list} rowKey={(r) => r.id} href={(r) => `/admin/activities/${r.id}`} onPage={setPage} empty="No activities yet." />
 *   <Field label="Name" name="name" value={v} onChange={(e) => set(e.target.value)} error={errors.name} required />
 *   <Field label="Status" as="select" value={v} onChange={...}><option>..</option></Field>
 *   <Field label="Image">{(a11y) => <Custom {...a11y} />}</Field>
 *   <ConfirmButton title="Archive this trek?" text="It leaves the public site." confirmLabel="Archive" onConfirm={async () => {...}}>Archive</ConfirmButton>
 *   toast('Saved'); toast('Could not save', 'error');
 */
import { placeholderFor } from './placeholders';
import { useCallback, useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, LoaderCircle, Search, X } from 'lucide-react';
import { ApiFailure, call } from '@/lib/api-client';

export type ListResponse<T> = { items: T[]; total: number; page: number; pageSize: number };
export type ListState<T> = ListResponse<T> & { loading: boolean; error: string; reload: () => void };

/** Loads a list. Keeps the previous rows on screen while the next page loads. Pass '' to pause. */
export function useList<T>(url: string): ListState<T> {
  const [data, setData] = useState<ListResponse<T>>({ items: [], total: 0, page: 1, pageSize: 25 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!url) return;
    const stop = new AbortController();
    setLoading(true);
    call<ListResponse<T>>(url, { signal: stop.signal })
      .then((d) => { setData(d); setError(''); setLoading(false); })
      .catch((e: Error) => { if (e.name === 'AbortError') return; setError(e.message); setLoading(false); });
    return () => stop.abort();
  }, [url, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...data, loading, error, reload };
}

/** Value that settles after typing stops. */
export function useDebounced<T>(value: T, ms = 300): T {
  const [v, set] = useState(value);
  useEffect(() => { const t = setTimeout(() => set(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/** State kept in the query string, so filters survive reload, back and sharing. Keys with an empty value are dropped. */
export function useQueryState<T extends Record<string, string>>(defaults: T): [T, (patch: Partial<T>) => void, boolean] {
  const [state, setState] = useState<T>(defaults);
  const [ready, setReady] = useState(false);
  const base = useRef(defaults);
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    setState((s) => Object.fromEntries(Object.keys(s).map((k) => [k, p.get(k) ?? s[k]])) as T);
    setReady(true);
  }, []);
  const patch = useCallback((next: Partial<T>) => setState((s) => ({ ...s, ...next })), []);
  useEffect(() => {
    if (!ready) return;
    const p = new URLSearchParams(location.search);
    for (const [k, v] of Object.entries(state)) { if (v && v !== base.current[k]) p.set(k, v); else p.delete(k); }
    const q = p.toString();
    history.replaceState(history.state, '', location.pathname + (q ? `?${q}` : '') + location.hash);
  }, [state, ready]);
  return [state, patch, ready];
}

/* ---------- toast ---------- */
let region: HTMLDivElement | null = null;
export function toast(message: string, tone: 'ok' | 'error' = 'ok'): void {
  if (typeof document === 'undefined') return;
  if (!region?.isConnected) {
    region = document.createElement('div');
    region.className = 'fixed inset-x-4 top-auto bottom-5 m-0 flex w-auto flex-col items-center gap-2 border-0 bg-transparent p-0 print:hidden';
    region.setAttribute('popover', 'manual');
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    document.body.append(region);
  }
  // Re-showing lifts the toast above any open dialog.
  try { if (region.matches(':popover-open')) region.hidePopover(); region.showPopover(); } catch { /* old browser: stays in the page */ }
  const el = document.createElement('div');
  el.className = `max-w-md rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lift ${tone === 'error' ? 'bg-red-800' : 'bg-teal-deep'}`;
  el.textContent = message;
  region.append(el);
  setTimeout(() => { el.remove(); if (region && !region.childElementCount) try { region.hidePopover(); } catch { /* not open */ } }, tone === 'error' ? 7000 : 4000);
}
/** Runs a write, shows the outcome, and returns true on success. */
export async function attempt(fn: () => Promise<unknown>, done?: string): Promise<boolean> {
  try { await fn(); if (done) toast(done); return true; } catch (e) { toast((e as Error).message, 'error'); return false; }
}
export const fieldErrors = (e: unknown): Record<string, string> => (e instanceof ApiFailure ? e.fields : {});

/* ---------- status ---------- */
type Tone = 'strong' | 'good' | 'warn' | 'bad' | 'info' | 'muted';
const TONES: Record<Tone, string> = {
  strong: 'bg-teal text-white', good: 'bg-[#e2f2e9] text-[#0d5136]', warn: 'bg-[#fdefd6] text-[#7a4300]', bad: 'bg-[#fbe5e3] text-[#8f1d14]', info: 'bg-[#e1edf4] text-[#164b69]', muted: 'bg-[#eceff0] text-[#4a565e]',
};
const STATUS: Record<string, [string, Tone]> = {
  new: ['New', 'strong'], contacted: ['Contacted', 'info'], pending: ['Pending', 'warn'], confirmed: ['Confirmed', 'good'], cancelled: ['Cancelled', 'muted'], completed: ['Completed', 'good'],
  draft: ['Draft', 'warn'], published: ['Published', 'good'], archived: ['Archived', 'muted'], hidden: ['Hidden', 'muted'], active: ['Active', 'good'], inactive: ['Inactive', 'muted'], sent: ['Sent', 'good'], skipped: ['Skipped', 'muted'], failed: ['Failed', 'bad'],
};
export function StatusPill({ status, label, tone }: { status: string; label?: string; tone?: Tone }) {
  const [text, t] = STATUS[status] ?? [status.replace(/_/g, ' '), 'muted' as Tone];
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${TONES[tone ?? t]}`}><i aria-hidden className="size-1.5 rounded-full bg-current" />{label ?? text}</span>;
}

/* ---------- table ---------- */
export type Column<T> = { key: string; label: string; render: (row: T) => ReactNode; align?: 'right'; /** Heads the card when the table has less than 56rem and turns into cards. */ primary?: boolean; className?: string };
type TableProps<T> = {
  caption: string; columns: Column<T>[]; rowKey: (row: T) => string; empty?: ReactNode;
  /** From useList. Or pass plain `rows`. */
  list?: ListState<T>; rows?: T[]; onPage?: (page: number) => void;
  /** Makes the primary cell a link. */ href?: (row: T) => string; actions?: (row: T) => ReactNode;
};
export function DataTable<T>({ caption, columns, rowKey, empty = 'Nothing here yet.', list, rows, onPage, href, actions }: TableProps<T>) {
  const items = list?.items ?? rows ?? [];
  const first = Boolean(list?.loading && !items.length);
  if (list?.error) return <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm"><p className="font-semibold text-red-800">{list.error}</p><button type="button" className="abtn mt-3" onClick={list.reload}>Try again</button></div>;
  if (first) return <div aria-busy="true" className="apanel space-y-3 p-5"><span className="sr-only">Loading {caption.toLowerCase()}</span>{[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-9 animate-pulse rounded-lg bg-[#edf2f2]" />)}</div>;
  if (!items.length) return <div className="apanel px-6 py-12 text-center text-sm leading-relaxed text-slate">{empty}</div>;
  const pages = list ? Math.max(1, Math.ceil(list.total / list.pageSize)) : 1;
  return (
    <div className="@container" aria-busy={list?.loading || undefined}>
      <div className={`apanel overflow-hidden transition-opacity @max-4xl:border-0 @max-4xl:bg-transparent @max-4xl:shadow-none ${list?.loading ? 'opacity-60' : ''}`}>
        <div className="relative @4xl:overflow-x-auto">
          <table role="table" className="w-full text-left text-sm @max-4xl:block">
            <caption className="sr-only">{caption}</caption>
            <thead role="rowgroup" className="border-b border-line bg-[#f6f9f9] text-xs text-slate @max-4xl:sr-only"><tr role="row">
              {columns.map((c) => <th role="columnheader" key={c.key} scope="col" className={`px-3 py-3 font-semibold whitespace-nowrap ${c.align === 'right' ? 'text-right' : ''}`}>{c.label}</th>)}
              {actions && <th role="columnheader" scope="col" className="px-3 py-3"><span className="sr-only">Actions</span></th>}
            </tr></thead>
            <tbody role="rowgroup" className="@max-4xl:grid @max-4xl:gap-3 @xl:@max-4xl:grid-cols-2 @4xl:divide-y @4xl:divide-line/70">
              {items.map((row) => (
                <tr role="row" key={rowKey(row)} className="relative transition-colors hover:bg-[#f6f9f9] @max-4xl:block @max-4xl:rounded-xl @max-4xl:border @max-4xl:border-line @max-4xl:bg-white @max-4xl:p-4">
                  {columns.map((c) => (
                    <td role="cell" key={c.key} data-label={c.primary ? undefined : c.label} className={`px-3 py-3 align-middle @max-4xl:flex @max-4xl:px-0 @max-4xl:py-1.5 ${c.primary ? '@max-4xl:block @max-4xl:pt-0 @max-4xl:pb-2 @max-4xl:text-base' : '@max-4xl:justify-between @max-4xl:gap-4 @max-4xl:text-right @max-4xl:before:shrink-0 @max-4xl:before:text-left @max-4xl:before:text-slate @max-4xl:before:content-[attr(data-label)]'} ${c.align === 'right' ? 'text-right tabular-nums' : ''} ${c.className ?? ''}`}>
                      {c.primary && href ? <a href={href(row)} className="inline-block py-1 font-semibold text-teal underline-offset-4 hover:underline @max-4xl:py-2 @4xl:min-w-28">{c.render(row)}</a> : <div className={`min-w-0 @max-4xl:[overflow-wrap:anywhere] ${c.align === 'right' ? '@4xl:whitespace-nowrap' : '@4xl:break-words'}`}>{c.render(row)}</div>}
                    </td>
                  ))}
                  {actions && <td role="cell" className="px-3 py-2 text-right @max-4xl:block @max-4xl:px-0 @max-4xl:pt-3 @max-4xl:pb-0"><div className="flex flex-wrap gap-2 @4xl:flex-nowrap @4xl:justify-end">{actions(row)}</div></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {list && <Pager page={list.page} pages={pages} total={list.total} pageSize={list.pageSize} onPage={onPage} />}
    </div>
  );
}
export function Pager({ page, pages, total, pageSize, onPage }: { page: number; pages: number; total: number; pageSize: number; onPage?: (p: number) => void }) {
  const from = (page - 1) * pageSize + 1;
  return (
    <div className="mt-3 flex items-center justify-between gap-4 text-sm text-slate">
      <p>{total <= pageSize ? `${total} in total` : `${from} to ${Math.min(total, page * pageSize)} of ${total}`}</p>
      {pages > 1 && onPage && <nav aria-label="Pages" className="flex items-center gap-2">
        <button type="button" className="aicon" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft size={18} /></button>
        <span className="tabular-nums">{page} / {pages}</span>
        <button type="button" className="aicon" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight size={18} /></button>
      </nav>}
    </div>
  );
}
export function SearchInput({ value, onChange, label, placeholder }: { value: string; onChange: (v: string) => void; label: string; placeholder?: string }) {
  return <label className="relative block min-w-0 flex-1"><span className="sr-only">{label}</span><Search aria-hidden size={17} className="absolute top-1/2 left-3 -translate-y-1/2 text-slate" /><input type="search" className="afield pl-9" value={value} placeholder={placeholder ?? label} onChange={(e) => onChange(e.target.value)} /></label>;
}

/* ---------- dialogs ---------- */
export function Modal({ open, onClose, title, children, footer, size = 'md' }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const width = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-4xl' }[size];
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { if (e.target !== e.currentTarget) return; e.preventDefault(); onClose(); }} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className={`m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] ${width} overflow-hidden rounded-2xl border-0 bg-white p-0 text-left text-ink shadow-lift backdrop:bg-teal-deep/60`}>
      {open && <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-line py-3 pr-3 pl-5"><h2 id={id} className="text-lg font-bold">{title}</h2><button type="button" className="aicon border-0" onClick={onClose} aria-label="Close"><X size={20} /></button></header>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-line bg-[#f6f9f9] px-5 py-3">{footer}</footer>}
      </div>}
    </dialog>
  );
}
type ConfirmProps = {
  children: ReactNode; title: string; text: ReactNode; confirmLabel: string; onConfirm: () => Promise<unknown>;
  tone?: 'danger' | 'normal'; className?: string; disabled?: boolean; ariaLabel?: string;
  /** The person must type this exactly before the action unlocks. */ requireText?: string;
};
/** Opens a confirmation. If onConfirm throws, the message is shown and the dialog stays open. */
export function ConfirmButton({ children, title, text, confirmLabel, onConfirm, tone = 'danger', className, disabled, ariaLabel, requireText }: ConfirmProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState('');
  const close = () => { if (!busy) { setOpen(false); setTyped(''); setError(''); } };
  const go = async () => {
    setBusy(true); setError('');
    try { await onConfirm(); setOpen(false); setTyped(''); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return <>
    <button type="button" disabled={disabled} aria-label={ariaLabel} className={className ?? (tone === 'danger' ? 'abtn abtn-danger' : 'abtn')} onClick={() => setOpen(true)}>{children}</button>
    <Modal open={open} onClose={close} title={title} size="sm" footer={<><button type="button" className="abtn" onClick={close} disabled={busy}>Go back</button><SubmitButton type="button" busy={busy} disabled={requireText !== undefined && typed !== requireText} onClick={go} className={tone === 'danger' ? 'abtn abtn-danger-solid' : 'abtn abtn-dark'}>{confirmLabel}</SubmitButton></>}>
      <div className="space-y-4 text-sm leading-relaxed">
        <div>{text}</div>
        {requireText !== undefined && <Field label={`Type ${requireText} to confirm`} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />}
        {error && <p role="alert" className="error">{error}</p>}
      </div>
    </Modal>
  </>;
}
export function SubmitButton({ busy, children, className = 'abtn abtn-primary', disabled, type = 'submit', ...rest }: ComponentProps<'button'> & { busy?: boolean }) {
  return <button {...rest} type={type} className={className} disabled={busy || disabled} aria-busy={busy || undefined}>{busy && <LoaderCircle aria-hidden size={16} className="animate-spin" />}{children}</button>;
}

/* ---------- form ---------- */
type A11y = { id: string; 'aria-describedby': string | undefined; 'aria-invalid': boolean | undefined };
type FieldBase = { label: string; error?: string; hint?: ReactNode; wrapClass?: string };
type FieldProps = FieldBase & (
  | ({ as?: 'input'; children?: undefined } & Omit<ComponentProps<'input'>, 'children'>)
  | ({ as: 'textarea'; children?: undefined } & Omit<ComponentProps<'textarea'>, 'children'>)
  | ({ as: 'select' } & ComponentProps<'select'>)
  | { as?: undefined; required?: boolean; children: (a11y: A11y) => ReactNode }
);
export function Field({ label, error, hint, wrapClass, as, children, ...props }: FieldProps) {
  const auto = useId();
  const id = (props as { id?: string }).id ?? auto;
  const describedBy = [hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(' ') || undefined;
  const a: A11y = { id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined };
  const control = typeof children === 'function' ? children(a)
    : as === 'textarea' ? <textarea rows={4} placeholder={placeholderFor(label)} {...(props as ComponentProps<'textarea'>)} {...a} className="afield" />
    : as === 'select' ? <select {...(props as ComponentProps<'select'>)} {...a} className="afield">{children as ReactNode}</select>
    : <input placeholder={placeholderFor(label)} {...(props as ComponentProps<'input'>)} {...a} className="afield" />;
  return (
    <div className={wrapClass}>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">{label}{'required' in props && props.required ? <span aria-hidden className="text-red-700"> *</span> : null}</label>
      {control}
      {hint && <p id={`${id}-h`} className="mt-1 text-xs leading-relaxed text-slate">{hint}</p>}
      {error && <p id={`${id}-e`} className="error">{error}</p>}
    </div>
  );
}
/** White section with a heading. */
export function Panel({ title, actions, children, className = '', flush = false }: { title?: string; actions?: ReactNode; children: ReactNode; className?: string; flush?: boolean }) {
  return <section className={`apanel ${className}`}>{title && <header className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4 pb-1"><h2 className="text-base font-bold">{title}</h2>{actions}</header>}<div className={flush ? '' : 'p-5 pt-3'}>{children}</div></section>;
}
