/** Building blocks shared by the content editors: document state, unsaved-change guard, repeatable rows, photos, SEO. */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, GripVertical, Film, ImagePlus, Images, LoaderCircle, Plus, Trash2 } from 'lucide-react';
import { Field, Modal, SubmitButton, fieldErrors, toast } from '../ui';
import { ApiFailure, call } from '@/lib/api-client';
import { sendFile } from '@/lib/admin-api';

export type Img = { src: string; alt: string; position?: string; credit?: string; creditUrl?: string };
export type Seo = { title?: string; description?: string; ogImage?: string; noindex?: boolean };
export type Errors = Record<string, string>;
export const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Asks before leaving with unsaved work: closing, reloading, links and the back button. */
export function useUnsavedGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const unload = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    // Cancelling the client-side transition turns it into a normal page load, which the browser guards.
    const soft = (e: Event) => { e.preventDefault(); };
    addEventListener('beforeunload', unload);
    document.addEventListener('astro:before-preparation', soft);
    return () => { removeEventListener('beforeunload', unload); document.removeEventListener('astro:before-preparation', soft); };
  }, [dirty]);
}

/** Holds the edited copy next to the saved one. `submit` sends it and reports problems. */
export function useDraft<T extends object>(initial: T) {
  const [saved, setSaved] = useState(initial);
  const [value, setValue] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [problem, setProblem] = useState<{ message: string; code: string } | null>(null);
  const [busy, setBusy] = useState('');
  const latest = useRef(value);
  useEffect(() => { latest.current = value; }, [value]);
  const dirty = !sameJson(saved, value);
  useUnsavedGuard(dirty);
  const set = useCallback((patch: Partial<T>) => setValue((v) => ({ ...v, ...patch })), []);
  const submit = async (action: string, send: (value: T, saved: T) => Promise<T>, done: string): Promise<boolean> => {
    if (busy) return false;
    const sent = value;
    setBusy(action); setProblem(null);
    try {
      const next = await send(sent, saved);
      setSaved(next); setErrors({});
      // Anything typed while the request was running stays in the form.
      setValue((now) => (now === sent ? next : now));
      toast(done);
      return true;
    } catch (e) {
      setErrors(fieldErrors(e));
      setProblem({ message: (e as Error).message, code: e instanceof ApiFailure ? e.code : 'error' });
      requestAnimationFrame(() => {
        const el = document.querySelector<HTMLElement>('main [aria-invalid="true"]');
        el?.closest('details')?.setAttribute('open', '');
        (el ?? document.getElementById('save-problem'))?.focus();
      });
      return false;
    } finally { setBusy(''); }
  };
  return { value, saved, set, setValue, errors, problem, setProblem, dirty, busy, submit };
}

/** Bar that stays at the bottom of the screen while editing. */
export function SaveBar({ dirty, busy, problem, children }: { dirty: boolean; busy: string; problem: { message: string; code: string } | null; children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-20 -mx-4 mt-6 border-t border-line bg-white/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
      {problem && <div id="save-problem" tabIndex={-1} role="alert" className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-medium text-red-800"><span>{problem.message}</span>{problem.code === 'conflict' && <button type="button" className="abtn" onClick={() => location.reload()}>Reload their version</button>}</div>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate" role="status">{busy ? 'Saving' : dirty ? <span className="font-semibold text-[#7a4300]">Unsaved changes</span> : 'All changes saved'}</p>
        <div className="flex flex-wrap gap-2">{children}</div>
      </div>
    </div>
  );
}

export function Toggle({ label, hint, checked, onChange, disabled }: { label: string; hint?: ReactNode; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-sm">
      <input type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden className="relative mt-0.5 h-6 w-10 shrink-0 rounded-full bg-[#7f959b] transition-colors peer-checked:bg-teal-mid peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-flame after:absolute after:top-1 after:left-1 after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-4" />
      <span><span className="font-semibold">{label}</span>{hint && <span className="mt-0.5 block text-xs leading-relaxed text-slate">{hint}</span>}</span>
    </label>
  );
}

/** Number box that may be empty. Empty is null, never 0. */
export function NumberField({ value, onChange, scale = 1, ...rest }: { label: string; value: number | null; onChange: (v: number | null) => void; /** Stored units per typed unit, e.g. 100 for rupees stored as paise. */ scale?: number; error?: string; hint?: ReactNode; min?: number; max?: number; required?: boolean; wrapClass?: string }) {
  const show = (v: number | null) => (v === null || Number.isNaN(v) ? '' : String(v / scale));
  const [text, setText] = useState(show(value));
  const parse = (t: string) => (t.trim() === '' ? null : Number.isFinite(Number(t)) ? (scale === 1 ? Number(t) : Math.round(Number(t) * scale)) : NaN);
  useEffect(() => { setText((t) => (Object.is(parse(t), value) ? t : show(value))); }, [value]);
  return <Field {...rest} type="number" inputMode="decimal" step="any" value={text} onWheel={(e) => e.currentTarget.blur()} onChange={(e) => { setText(e.target.value); onChange(parse(e.target.value)); }} />;
}

/** A list edited as one entry per line, which is the fastest way to paste from a document. */
export function LinesField({ label, value, onChange, errors, name, hint, rows = 6 }: { label: string; value: string[]; onChange: (v: string[]) => void; errors: Errors; name: string; hint?: string; rows?: number }) {
  const split = (t: string) => t.split('\n').map((l) => l.replace(/^\s*[-*\u2022]\s+/, '').trim()).filter(Boolean);
  const [text, setText] = useState(value.join('\n'));
  useEffect(() => { setText((t) => (sameJson(split(t), value) ? t : value.join('\n'))); }, [value]);
  const bad = Object.entries(errors).find(([k]) => k === name || k.startsWith(`${name}.`));
  const line = bad?.[0].split('.')[1];
  return <Field as="textarea" label={label} rows={rows} value={text} hint={hint ?? `One per line. ${value.length} ${value.length === 1 ? 'entry' : 'entries'}.`} error={bad ? `${line ? `Line ${Number(line) + 1}: ` : ''}${bad[1]}` : undefined} onChange={(e) => { setText(e.target.value); onChange(split(e.target.value)); }} />;
}

let counter = 0;
const nextKey = () => `k${++counter}`;
/** Rows that can be added, removed and reordered with buttons or by dragging the handle. */
export function Repeater<T>({ items, onChange, make, addLabel, noun, titleOf, children, errors, name, collapsible = false, max = 60, empty }: {
  items: T[]; onChange: (v: T[]) => void; make: () => T; addLabel: string; noun: string; titleOf: (item: T, i: number) => string; children: (item: T, set: (patch: Partial<T>) => void, i: number) => ReactNode;
  errors: Errors; name: string; collapsible?: boolean; max?: number; empty?: string;
}) {
  const [keys, setKeys] = useState(() => items.map((_, i) => `s${i}`));
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [opened, setOpened] = useState('');
  const [said, setSaid] = useState('');
  const list = useRef<HTMLOListElement>(null);
  const ids = items.map((_, i) => keys[i] ?? `x${i}`);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    const [a, k] = [[...items], [...ids]];
    a.splice(to, 0, ...a.splice(from, 1)); k.splice(to, 0, ...k.splice(from, 1));
    onChange(a); setKeys(k); setSaid(`${noun} moved to position ${to + 1} of ${items.length}`);
  };
  const add = () => { const k = nextKey(); onChange([...items, make()]); setKeys([...ids, k]); setOpened(k); setTimeout(() => list.current?.querySelector<HTMLElement>(`[data-key="${k}"] :is(input,textarea,select)`)?.focus(), 30); };
  const remove = (i: number) => { onChange(items.filter((_, x) => x !== i)); setKeys(ids.filter((_, x) => x !== i)); setSaid(`${noun} ${i + 1} removed`); };
  const hasError = (i: number) => Object.keys(errors).some((k) => k.startsWith(`${name}.${i}.`));
  return (
    <div>
      <p className="sr-only" role="status">{said}</p>
      {errors[name] && <p className="error mb-3" role="alert">{errors[name]}</p>}
      {items.length === 0 && empty && <p className="rounded-lg bg-[#f6f9f9] px-4 py-5 text-sm text-slate">{empty}</p>}
      <ol ref={list} className="space-y-3">
        {items.map((item, i) => {
          const body = <div className="space-y-4 px-3 pb-4 sm:px-4">{children(item, (patch) => onChange(items.map((x, n) => (n === i ? { ...x, ...patch } : x))), i)}</div>;
          const title = <span className="min-w-0 flex-1 truncate text-sm font-semibold">{titleOf(item, i)}</span>;
          return (
            <li key={ids[i]} data-key={ids[i]}
              onDragOver={(e) => { if (drag === null) return; e.preventDefault(); setOver(i); }} onDrop={(e) => { if (drag === null) return; e.preventDefault(); move(drag, i); setDrag(null); setOver(null); }}
              className={`rounded-xl border bg-white transition-colors ${over === i && drag !== null && drag !== i ? 'border-teal bg-[#edf2f2]' : hasError(i) ? 'border-red-700' : 'border-line'} ${drag === i ? 'opacity-50' : ''}`}>
              <div className="flex items-center gap-1 p-2 pl-1">
                <span draggable title="Drag to reorder" aria-hidden className="hidden h-11 w-8 cursor-grab items-center justify-center text-slate md:flex" onDragStart={(e) => { setDrag(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); }} onDragEnd={() => { setDrag(null); setOver(null); }}><GripVertical size={18} /></span>
                {collapsible ? <button type="button" aria-expanded={opened === ids[i] || hasError(i)} onClick={() => setOpened(opened === ids[i] ? '' : ids[i])} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left hover:bg-[#edf2f2]"><ChevronDown aria-hidden size={16} className={`shrink-0 transition-transform ${opened === ids[i] || hasError(i) ? '' : '-rotate-90'}`} />{title}</button> : <span className="flex min-w-0 flex-1 pl-2">{title}</span>}
                <button type="button" className="aicon border-0" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`Move ${noun.toLowerCase()} ${i + 1} up`}><ChevronUp size={18} /></button>
                <button type="button" className="aicon border-0" disabled={i === items.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move ${noun.toLowerCase()} ${i + 1} down`}><ChevronDown size={18} /></button>
                <button type="button" className="aicon border-0 text-red-800" onClick={() => remove(i)} aria-label={`Remove ${noun.toLowerCase()} ${i + 1}`}><Trash2 size={17} /></button>
              </div>
              {(!collapsible || opened === ids[i] || hasError(i)) && body}
            </li>
          );
        })}
      </ol>
      <button type="button" className="abtn mt-3" disabled={items.length >= max} onClick={add}><Plus size={17} aria-hidden />{addLabel}</button>
    </div>
  );
}
export function FaqEditor({ value, onChange, errors, name = 'faqs' }: { value: { q: string; a: string }[]; onChange: (v: { q: string; a: string }[]) => void; errors: Errors; name?: string }) {
  return <Repeater items={value} onChange={onChange} make={() => ({ q: '', a: '' })} addLabel="Add question" noun="Question" name={name} errors={errors} collapsible titleOf={(f, i) => f.q || `Question ${i + 1}`} empty="No questions yet. Add the ones customers actually ask.">
    {(f, set, i) => <><Field label="Question" value={f.q} maxLength={300} error={errors[`${name}.${i}.q`]} onChange={(e) => set({ q: e.target.value })} /><Field as="textarea" label="Answer" rows={4} value={f.a} maxLength={3000} error={errors[`${name}.${i}.a`]} onChange={(e) => set({ a: e.target.value })} /></>}
  </Repeater>;
}

/* ---------- photos ---------- */
const MAX = 10 * 1024 * 1024;
/** Set by the build for hosts that refuse bodies over 4.5 MB (Vercel). */
const SMALL = Boolean(import.meta.env.PUBLIC_SMALL_UPLOADS), SMALL_MAX = 4 * 1024 * 1024;
/** Redraws a large photo at 2400 px, wider than the largest copy the site keeps. */
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error('This photo could not be read. Save it as JPEG and try again.'); });
  const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  const out = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.9));
  if (!out || out.size > SMALL_MAX) throw new Error('This photo is too large. Export a smaller copy and try again.');
  return out;
}
export const ACCEPT = 'image/jpeg,image/png,image/webp,image/avif';
export async function uploadPhoto(file: File): Promise<{ src: string; width: number; height: number }> {
  if (file.size > MAX) throw new Error(`${file.name} is larger than 10 MB. Export a smaller copy and try again.`);
  return sendFile('/api/admin/upload', SMALL && file.size > SMALL_MAX ? await shrink(file) : file);
}
export const thumb = (src: string) => (/^\/(images|uploads)\/.+\.webp$/.test(src) ? src.replace(/\.webp$/, '-640.webp') : src);

export function PhotoLibrary({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (img: Img) => void }) {
  const [items, setItems] = useState<Img[] | null>(null);
  const [failed, setFailed] = useState('');
  useEffect(() => {
    if (!open) return;
    setFailed('');
    call<{ photos: Img[] }>('/api/admin/upload').then((d) => setItems(d.photos)).catch((e: Error) => setFailed(e.message));
  }, [open]);
  return (
    <Modal open={open} onClose={onClose} title="Photo library" size="lg">
      {failed ? <p role="alert" className="error">{failed}</p> : !items ? <p className="text-sm text-slate">Loading photos</p> : items.length === 0 ? <p className="text-sm text-slate">No photos yet. Upload one first.</p> :
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">{items.map((p, i) => <li key={p.src}><button type="button" onClick={() => { onPick(p); onClose(); }} aria-label={p.alt || `Uploaded photo ${i + 1}`} className="block aspect-[4/3] w-full overflow-hidden rounded-lg border border-line bg-[#edf2f2] hover:border-teal"><img src={thumb(p.src)} alt="" loading="lazy" className="h-full w-full object-cover" /></button></li>)}</ul>}
    </Modal>
  );
}
const clean = (i: Img): Img => ({ src: i.src, alt: i.alt, ...(i.position ? { position: i.position } : {}), ...(i.credit ? { credit: i.credit } : {}), ...(i.creditUrl ? { creditUrl: i.creditUrl } : {}) });

/** Upload or pick buttons. `onAdd` receives each finished photo. */
export function PhotoButtons({ onAdd, multiple = false, label = 'Upload photo' }: { onAdd: (img: Img) => void; multiple?: boolean; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [left, setLeft] = useState(0);
  const [library, setLibrary] = useState(false);
  const upload = async (files: File[]) => {
    setLeft(files.length);
    for (const f of files) {
      try { const r = await uploadPhoto(f); onAdd({ src: r.src, alt: '' }); if (r.width < 1200) toast(`${f.name} is only ${r.width} px wide and may look soft on large screens.`); } catch (e) { toast(`${f.name}: ${(e as Error).message}`, 'error'); }
      setLeft((n) => n - 1);
    }
  };
  return (
    <div className="flex flex-wrap gap-2">
      <input ref={input} type="file" accept={ACCEPT} multiple={multiple} hidden onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; void upload(files); }} />
      <button type="button" className="abtn" disabled={left > 0} onClick={() => input.current?.click()}>{left > 0 ? <LoaderCircle size={17} className="animate-spin" aria-hidden /> : <ImagePlus size={17} aria-hidden />}{left > 0 ? `Uploading, ${left} left` : label}</button>
      <button type="button" className="abtn" onClick={() => setLibrary(true)}><Images size={17} aria-hidden />Choose from library</button>
      <PhotoLibrary open={library} onClose={() => setLibrary(false)} onPick={(p) => onAdd(clean(p))} />
    </div>
  );
}
/** The photo as it will be cropped. A click sets the focus point; the text field beside it does the same for the keyboard. */
export function FocusPhoto({ value, onChange, className = 'aspect-[16/10]' }: { value: Img; onChange: (position: string) => void; className?: string }) {
  const [x, y] = /^\d/.test(value.position ?? '') ? (value.position ?? '').split(/\s+/) : ['50%', '50%'];
  return (
    <div className={`relative cursor-crosshair overflow-hidden rounded-lg border border-line bg-[#edf2f2] ${className}`} title="Click the most important part of the photo"
      onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); onChange(`${Math.round(((e.clientX - b.left) / b.width) * 100)}% ${Math.round(((e.clientY - b.top) / b.height) * 100)}%`); }}>
      <img src={thumb(value.src)} alt={value.alt} loading="lazy" className="h-full w-full object-cover" style={{ objectPosition: value.position || undefined }} />
      {value.position && <span aria-hidden className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-teal shadow" style={{ left: x, top: y ?? '50%' }} />}
    </div>
  );
}
function PhotoText({ value, set, errors, name }: { value: Img; set: (p: Partial<Img>) => void; errors: Errors; name: string }) {
  return <>
    <Field label="Description of the photo" required value={value.alt} maxLength={250} hint="Read aloud to people who cannot see it. Say what is in the photo." error={errors[`${name}.alt`] ?? errors[`${name}.src`]} onChange={(e) => set({ alt: e.target.value })} />
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Field wrapClass="sm:col-span-2" label="Focus point" value={value.position ?? ''} maxLength={40} hint="What stays visible when the photo is cropped. Click it on the photo, or type two percentages." error={errors[`${name}.position`]} onChange={(e) => set({ position: e.target.value })} />
      <Field label="Photo credit" value={value.credit ?? ''} maxLength={160} error={errors[`${name}.credit`]} onChange={(e) => set({ credit: e.target.value })} />
      <Field label="Credit link" type="url" value={value.creditUrl ?? ''} maxLength={500} error={errors[`${name}.creditUrl`]} onChange={(e) => set({ creditUrl: e.target.value })} />
    </div>
  </>;
}
export function PhotoField({ value, onChange, errors, name, title = 'Main photo' }: { value: Img | null; onChange: (v: Img | null) => void; errors: Errors; name: string; title?: string }) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold">{title}</p>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[240px_1fr]">
        <div className="md:self-start">{value ? <FocusPhoto value={value} onChange={(position) => onChange({ ...value, position })} /> : <p className="grid aspect-[16/10] place-items-center rounded-lg border border-dashed border-[#c2cdce] bg-[#f6f9f9] text-sm text-slate">No photo yet</p>}</div>
        <div className="space-y-4">
          {value && <PhotoText value={value} set={(p) => onChange({ ...value, ...p })} errors={errors} name={name} />}
          <div className="flex flex-wrap gap-2"><PhotoButtons label={value ? 'Replace' : 'Upload photo'} onAdd={(p) => onChange(p)} />{value && <button type="button" className="abtn abtn-danger" onClick={() => onChange(null)}>Remove</button>}</div>
          {errors[name] && <p className="error" role="alert">{errors[name]}</p>}
        </div>
      </div>
    </div>
  );
}
/** Homepage and sharing photos are stored as an address only. */
export function PhotoSrcField({ value, onChange, error, label }: { value: string; onChange: (src: string) => void; error?: string; label: string }) {
  return <div><p className="mb-2 text-sm font-semibold">{label}</p><div className="flex flex-wrap items-center gap-4"><div className="aspect-[16/10] w-52 overflow-hidden rounded-lg border border-line bg-[#edf2f2]">{value ? <img src={thumb(value)} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center text-sm text-slate">None chosen</span>}</div><PhotoButtons label="Replace" onAdd={(p) => onChange(p.src)} /></div>{error && <p className="error" role="alert">{error}</p>}</div>;
}
export function PhotoList({ value, onChange, errors, name = 'images' }: { value: Img[]; onChange: (update: (now: Img[]) => Img[]) => void; errors: Errors; name?: string }) {
  const move = (from: number, to: number) => onChange((v) => { const a = [...v]; a.splice(to, 0, ...a.splice(from, 1)); return a; });
  return (
    <div>
      <p className="mb-2 text-sm font-semibold">Gallery photos</p>
      {errors[name] && <p className="error mb-2" role="alert">{errors[name]}</p>}
      <ol className="mb-3 space-y-3">
        {value.map((p, i) => (
          <li key={`${p.src}${i}`} className={`grid gap-4 rounded-xl border p-3 md:grid-cols-[160px_1fr_auto] ${Object.keys(errors).some((k) => k.startsWith(`${name}.${i}.`)) ? 'border-red-700' : 'border-line'}`}>
            <div><FocusPhoto className="aspect-[4/3]" value={p} onChange={(position) => onChange((v) => v.map((q, n) => (n === i ? { ...q, position } : q)))} /></div>
            <div className="space-y-4"><PhotoText value={p} set={(x) => onChange((v) => v.map((q, n) => (n === i ? { ...q, ...x } : q)))} errors={errors} name={`${name}.${i}`} /></div>
            <div className="flex gap-1 md:flex-col">
              <button type="button" className="aicon" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`Move photo ${i + 1} earlier`}><ChevronUp size={18} /></button>
              <button type="button" className="aicon" disabled={i === value.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move photo ${i + 1} later`}><ChevronDown size={18} /></button>
              <button type="button" className="aicon text-red-800" onClick={() => onChange((v) => v.filter((_, n) => n !== i))} aria-label={`Remove photo ${i + 1}`}><Trash2 size={17} /></button>
            </div>
          </li>
        ))}
      </ol>
      <PhotoButtons multiple label="Upload photos" onAdd={(p) => onChange((v) => [...v, p])} />
    </div>
  );
}

/* ---------- clips ---------- */
export const MAX_CLIP = SMALL ? SMALL_MAX : 50 * 1024 * 1024;
export const CLIP_MB = MAX_CLIP / 1024 / 1024;
export async function uploadClip(file: File, onProgress: (percent: number) => void): Promise<string> {
  if (file.size > MAX_CLIP) throw new Error(`${file.name} is larger than ${CLIP_MB} MB. ${SMALL ? 'Put it on YouTube and paste the link instead.' : 'Shorten it or export it at a lower quality.'}`);
  if (!/^video\/(mp4|webm)$/.test(file.type)) throw new Error('Use an MP4 or WebM clip. Phone clips that end in .mov need to be exported as MP4 first.');
  return (await sendFile<{ src: string }>('/api/admin/upload', file, onProgress)).src;
}
/** Takes a still from the start of a clip, to show before it plays. Null when the browser cannot read the clip. */
export async function posterOf(file: File): Promise<string | null> {
  const video = document.createElement('video'), url = URL.createObjectURL(file);
  try {
    video.muted = true; video.playsInline = true; video.preload = 'auto'; video.src = url;
    const event = (name: string) => new Promise<void>((ok, fail) => { video.addEventListener(name, () => ok(), { once: true }); video.addEventListener('error', () => fail(new Error('unreadable')), { once: true }); setTimeout(() => fail(new Error('slow')), 8000); });
    await event('loadeddata');
    const seeked = event('seeked');
    video.currentTime = Math.min(1, (video.duration || 2) / 2);
    await seeked;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    canvas.getContext('2d')!.drawImage(video, 0, 0);
    const still = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.9));
    return still ? (await sendFile<{ src: string }>('/api/admin/upload', still)).src : null;
  } catch { return null; } finally { URL.revokeObjectURL(url); }
}
const isFile = (src: string) => /\.(mp4|webm)$/i.test(src);
/** An uploaded clip or a link to one. `onPoster` also receives a still when a file is uploaded. */
export function VideoField({ label, value, onChange, error, hint, onPoster }: { label: string; value: string; onChange: (v: string) => void; error?: string; hint?: string; onPoster?: (src: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const upload = async (file: File | undefined) => {
    if (!file) return;
    setProgress(0);
    try {
      onChange(await uploadClip(file, setProgress));
      if (onPoster) { const still = await posterOf(file); if (still) onPoster(still); }
    } catch (e) { toast((e as Error).message, 'error'); }
    setProgress(null);
  };
  return (
    <div className="space-y-3">
      <Field label={label} value={value} maxLength={500} placeholder="Upload a clip, or paste a link" hint={hint ?? `MP4 or WebM, up to ${CLIP_MB} MB. Short clips without sound load best on phones.`} error={error} onChange={(e) => onChange(e.target.value.trim())} />
      {isFile(value) && !error && <video key={value} src={value} controls muted playsInline preload="metadata" className="max-h-56 rounded-lg bg-teal-deep" />}
      <div className="flex flex-wrap items-center gap-2">
        <input ref={input} type="file" accept="video/mp4,video/webm" hidden onChange={(e) => { const f = e.target.files?.[0]; void upload(f); e.target.value = ''; }} />
        <button type="button" className="abtn" disabled={progress !== null} onClick={() => input.current?.click()}>{progress === null ? <Film size={17} aria-hidden /> : <LoaderCircle size={17} className="animate-spin" aria-hidden />}{progress === null ? (value ? 'Replace clip' : 'Upload clip') : progress < 100 ? `Uploading ${progress}%` : 'Finishing'}</button>
        {value && progress === null && <button type="button" className="abtn abtn-danger" onClick={() => onChange('')}>Remove clip</button>}
      </div>
    </div>
  );
}

/* ---------- SEO ---------- */
function LengthHint({ n, from, to }: { n: number; from: number; to: number }) {
  const note = n === 0 ? 'so the page uses its own text' : n < from ? 'a little short' : n > to ? 'may be cut off in search results' : 'good length';
  return <span className={n > to ? 'font-semibold text-[#7a4300]' : undefined}>{n} characters, {note}. Aim for {from} to {to}.</span>;
}
export function SearchPreview({ title, description, path }: { title: string; description: string; path: string }) {
  const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, '')} ...` : s);
  return (
    <figure className="rounded-xl border border-line p-4">
      <figcaption className="mb-2 text-xs text-slate">Approximate search result</figcaption>
      <p className="truncate text-xs text-slate">{path === '/' ? 'Maa Laxmi Adventure' : `Maa Laxmi Adventure${path.replace(/\//g, ' \u203a ')}`}</p>
      <p className="mt-0.5 text-lg leading-snug text-[#1a0dab]">{cut(title, 60) || 'Page title'}</p>
      <p className="mt-1 text-sm leading-relaxed text-slate">{cut(description, 160) || 'No description yet.'}</p>
    </figure>
  );
}
export function SeoText({ title, description, onChange, errors, prefix = 'seo.' }: { title: string; description: string; onChange: (p: { title?: string; description?: string }) => void; errors: Errors; prefix?: string }) {
  return <>
    <Field label="Search title" value={title} maxLength={120} hint={<LengthHint n={title.length} from={30} to={60} />} error={errors[`${prefix}title`]} onChange={(e) => onChange({ title: e.target.value })} />
    <Field as="textarea" label="Search description" rows={3} value={description} maxLength={320} hint={<LengthHint n={description.length} from={90} to={160} />} error={errors[`${prefix}description`]} onChange={(e) => onChange({ description: e.target.value })} />
  </>;
}
export function SeoFields({ value, onChange, errors, path, fallback }: { value: Seo; onChange: (v: Seo) => void; errors: Errors; path: string; fallback: { title: string; description: string } }) {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <div className="space-y-4">
        <SeoText title={value.title ?? ''} description={value.description ?? ''} onChange={(p) => onChange({ ...value, ...p })} errors={errors} />
        <Toggle label="Hide this page from search engines" checked={Boolean(value.noindex)} onChange={(noindex) => onChange({ ...value, noindex })} hint="People can still open it from the site." />
      </div>
      <div className="space-y-4">
        <SearchPreview title={value.title || fallback.title} description={value.description || fallback.description} path={path} />
        <PhotoSrcField label="Sharing photo (optional)" value={value.ogImage ?? ''} error={errors['seo.ogImage']} onChange={(ogImage) => onChange({ ...value, ogImage })} />
        {value.ogImage && <button type="button" className="abtn" onClick={() => onChange({ ...value, ogImage: '' })}>Use the main photo instead</button>}
      </div>
    </div>
  );
}
export { SubmitButton };
