import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, LoaderCircle, Play, Upload } from 'lucide-react';
import { ConfirmButton, Field, Modal, StatusPill, SubmitButton, attempt, fieldErrors, toast, useList } from '../ui';
import { send } from '@/lib/admin-api';
import { GALLERY_CATEGORIES, GALLERY_LABEL as LABEL, type GalleryCategory as Category } from '@/lib/constants';
import { ACCEPT, CLIP_MB, FocusPhoto, PhotoButtons, VideoField, posterOf, thumb, uploadClip, uploadPhoto, type Errors, type Img } from './kit';

type Row = { id: string; updatedAt: string; image: Img; videoUrl: string; category: Category; order: number; published: boolean };
/** `src` is the photo, or the still shown before a clip plays. */
type Pending = { key: string; name: string; src: string; videoUrl: string; alt: string };
const TYPES = `${ACCEPT},video/mp4,video/webm`;

export default function Gallery() {
  const list = useList<Row>('/api/admin/gallery');
  const [moved, setMoved] = useState<Row[] | null>(null);
  const [filter, setFilter] = useState<Category | ''>('');
  const [editing, setEditing] = useState<Row | null>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [left, setLeft] = useState(0);
  const [percent, setPercent] = useState(0);
  const [drag, setDrag] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const all = moved ?? list.items;
  const shown = filter ? all.filter((r) => r.category === filter) : all;
  const reload = () => { setMoved(null); list.reload(); };

  const pick = async (files: File[]) => {
    setLeft(files.length);
    for (const f of files) {
      try {
        if (f.type.startsWith('video/')) {
          setPercent(1);
          const videoUrl = await uploadClip(f, setPercent), still = await posterOf(f);
          setPending((p) => [...p, { key: videoUrl, name: f.name, src: still ?? '', videoUrl, alt: '' }]);
        } else { const r = await uploadPhoto(f); setPending((p) => [...p, { key: r.src, name: f.name, src: r.src, videoUrl: '', alt: '' }]); }
      } catch (e) { toast(`${f.name}: ${(e as Error).message}`, 'error'); }
      setPercent(0); setLeft((n) => n - 1);
    }
  };
  /** Moves within what is on screen, then saves the order of the whole gallery. */
  const move = async (id: string, targetId: string | undefined) => {
    if (!targetId || id === targetId) return;
    const next = [...all];
    const from = next.findIndex((r) => r.id === id);
    const to = next.findIndex((r) => r.id === targetId);
    next.splice(to, 0, ...next.splice(from, 1));
    setMoved(next);
    if (!(await attempt(() => send('/api/admin/gallery', 'PUT', { ids: next.map((r) => r.id) }), 'Order saved'))) setMoved(null);
    else list.reload();
  };
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Category" className="flex flex-wrap gap-2">{(['', ...GALLERY_CATEGORIES] as const).map((c) => <button key={c} type="button" className="achip" aria-pressed={filter === c} onClick={() => setFilter(c)}>{c ? LABEL[c] : 'All'}</button>)}</div>
        <span className="flex-1" />
        <input ref={input} type="file" accept={TYPES} multiple hidden onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; void pick(files); }} />
        <button type="button" className="abtn abtn-primary" disabled={left > 0} onClick={() => input.current?.click()}>{left ? <LoaderCircle size={17} aria-hidden className="animate-spin" /> : <Upload size={17} aria-hidden />}{left ? (percent ? `Uploading clip, ${percent}%` : `Uploading, ${left} left`) : 'Upload photos or clips'}</button>
      </div>
      <p className="text-sm text-slate">Photos: JPEG, PNG, WebP or AVIF, up to 10 MB. Clips: MP4 or WebM, up to {CLIP_MB} MB. Upload only what you own or have permission to use. Location and camera details are removed from photos.</p>
      {list.error ? <div role="alert" className="apanel p-5 text-sm"><p className="font-semibold text-red-800">{list.error}</p><button type="button" className="abtn mt-3" onClick={reload}>Try again</button></div>
        : list.loading && !all.length ? <p className="text-sm text-slate" aria-busy="true">Loading photos</p>
        : !shown.length ? <p className="apanel px-6 py-12 text-center text-sm text-slate">{filter ? 'No photos in this category.' : 'No photos yet. Upload the first ones.'}</p>
        : <ul className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{shown.map((r, i) => (
          <li key={r.id} draggable onDragStart={(e) => { setDrag(r.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', r.id); }} onDragEnd={() => setDrag('')} onDragOver={(e) => { if (drag) e.preventDefault(); }} onDrop={(e) => { e.preventDefault(); void move(drag, r.id); setDrag(''); }} className={`apanel flex flex-col overflow-hidden ${drag === r.id ? 'opacity-50' : ''}`}>
            <div className="relative"><img src={thumb(r.image.src)} alt={r.image.alt} loading="lazy" draggable={false} style={{ objectPosition: r.image.position || undefined }} className={`aspect-[4/3] w-full bg-[#edf2f2] object-cover ${r.published ? '' : 'opacity-50'}`} />{r.videoUrl && <span className="absolute bottom-2 left-2 inline-flex items-center gap-1.5 rounded-md bg-teal-deep px-2 py-1 text-xs font-semibold text-white"><Play size={12} aria-hidden />Clip</span>}</div>
            <div className="flex flex-1 flex-col gap-3 p-3">
              <p className="line-clamp-2 text-sm">{r.image.alt || <span className="font-semibold text-red-800">No description</span>}</p>
              <p className="mt-auto flex items-center justify-between gap-2 text-xs text-slate">{LABEL[r.category]}<StatusPill status={r.published ? 'published' : 'hidden'} /></p>
              <div className="flex items-center gap-1">
                <button type="button" className="aicon" disabled={i === 0} aria-label={`Move earlier: ${r.image.alt}`} onClick={() => move(r.id, shown[i - 1]?.id)}><ChevronLeft size={18} /></button>
                <button type="button" className="aicon" disabled={i === shown.length - 1} aria-label={`Move later: ${r.image.alt}`} onClick={() => move(r.id, shown[i + 1]?.id)}><ChevronRight size={18} /></button>
                <button type="button" className="abtn flex-1" aria-label={`Edit: ${r.image.alt}`} onClick={() => setEditing(r)}>Edit</button>
              </div>
            </div>
          </li>))}</ul>}
      {editing && <EditModal key={editing.id} row={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      {pending.length > 0 && left === 0 && <NewModal items={pending} order={(all.at(-1)?.order ?? 0) + 10} onChange={setPending} onSaved={reload} />}
    </div>
  );
}
function NewModal({ items, order, onChange, onSaved }: { items: Pending[]; order: number; onChange: (p: Pending[]) => void; onSaved: () => void }) {
  const [category, setCategory] = useState<Category>('rafting');
  const [published, setPublished] = useState(true);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const missing = Object.fromEntries(items.filter((p) => !p.alt.trim() || !p.src).map((p) => [p.key, p.src ? 'Say what it shows' : 'Choose a cover photo for this clip']));
    setErrors(missing);
    if (Object.keys(missing).length) return;
    setBusy(true);
    let rest = items;
    for (const [i, p] of items.entries()) {
      try { await send('/api/admin/gallery', 'POST', { image: { src: p.src, alt: p.alt }, videoUrl: p.videoUrl, category, published, order: order + i * 10 }); rest = rest.filter((x) => x.key !== p.key); } catch (e) { setErrors((x) => ({ ...x, [p.key]: (e as Error).message })); }
    }
    setBusy(false); onChange(rest); onSaved();
    if (!rest.length) toast(items.length === 1 ? 'Added' : `${items.length} added`);
  };
  return (
    <Modal open onClose={() => { if (!busy) onChange([]); }} title={items.length === 1 ? 'Add to the gallery' : `Add ${items.length} items`} footer={<><button type="button" className="abtn" disabled={busy} onClick={() => onChange([])}>Discard</button><SubmitButton type="button" busy={busy} onClick={save}>Add to gallery</SubmitButton></>}>
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2"><Field as="select" label="Category" value={category} onChange={(e) => setCategory(e.target.value as Category)}>{GALLERY_CATEGORIES.map((c) => <option key={c} value={c}>{LABEL[c]}</option>)}</Field><Field as="select" label="Visibility" value={published ? '1' : ''} onChange={(e) => setPublished(Boolean(e.target.value))}><option value="1">Show on the site</option><option value="">Keep hidden</option></Field></div>
        <ul className="space-y-4">{items.map((p) => <li key={p.key} className="grid grid-cols-[88px_1fr] gap-3">{p.src ? <img src={thumb(p.src)} alt="" className="aspect-square w-full rounded-lg object-cover" /> : <span className="grid aspect-square place-items-center rounded-lg bg-[#edf2f2]"><Play size={20} aria-hidden /></span>}<div className="space-y-3"><Field label={p.videoUrl ? 'Describe this clip' : 'Describe this photo'} hint={p.name} required maxLength={250} value={p.alt} error={errors[p.key]} onChange={(e) => onChange(items.map((x) => (x.key === p.key ? { ...x, alt: e.target.value } : x)))} />{!p.src && <PhotoButtons label="Upload cover photo" onAdd={(img) => onChange(items.map((x) => (x.key === p.key ? { ...x, src: img.src } : x)))} />}</div></li>)}</ul>
      </div>
    </Modal>
  );
}
function EditModal({ row, onClose, onSaved }: { row: Row; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState({ image: row.image, videoUrl: row.videoUrl ?? '', category: row.category, published: row.published });
  const image = (p: Partial<Img>) => setV((x) => ({ ...x, image: { ...x.image, ...p } }));
  const [errors, setErrors] = useState<Errors>({});
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true); setErrors({}); setProblem('');
    try { await send(`/api/admin/gallery/${row.id}`, 'PATCH', { ...v, version: row.updatedAt }); toast('Saved'); onSaved(); } catch (e) { setErrors(fieldErrors(e)); setProblem((e as Error).message); setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={v.videoUrl ? 'Edit clip' : 'Edit photo'} footer={<><ConfirmButton title="Delete this from the gallery?" text="Other pages that use the same photo or clip keep it." confirmLabel="Delete" onConfirm={async () => { await send(`/api/admin/gallery/${row.id}`, 'DELETE'); toast('Deleted'); onSaved(); }}>Delete</ConfirmButton><span className="flex-1" /><button type="button" className="abtn" onClick={onClose}>Cancel</button><SubmitButton form="photo-form" busy={busy}>Save</SubmitButton></>}>
      <form id="photo-form" noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <div className="grid items-start gap-3 sm:grid-cols-[240px_1fr]"><FocusPhoto value={v.image} onChange={(position) => image({ position })} /><div className="space-y-3"><Field label="Focus point" value={v.image.position ?? ''} hint="Click the photo, or type two percentages." error={errors['image.position']} onChange={(e) => image({ position: e.target.value })} /><PhotoButtons label={v.videoUrl ? 'Replace cover' : 'Replace photo'} onAdd={(p) => image(p)} /></div></div>
        <Field label="Description of the photo" required maxLength={250} value={v.image.alt} error={errors['image.alt']} onChange={(e) => image({ alt: e.target.value })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Photo credit" maxLength={160} value={v.image.credit ?? ''} error={errors['image.credit']} onChange={(e) => image({ credit: e.target.value })} />
          <Field label="Credit link" type="url" maxLength={500} value={v.image.creditUrl ?? ''} error={errors['image.creditUrl']} onChange={(e) => image({ creditUrl: e.target.value })} />
          <Field as="select" label="Category" value={v.category} onChange={(e) => setV({ ...v, category: e.target.value as Category })}>{GALLERY_CATEGORIES.map((c) => <option key={c} value={c}>{LABEL[c]}</option>)}</Field>
          <Field as="select" label="Visibility" value={v.published ? '1' : ''} onChange={(e) => setV({ ...v, published: Boolean(e.target.value) })}><option value="1">Show on the site</option><option value="">Hidden</option></Field>
        </div>
        <VideoField label="Clip (optional)" value={v.videoUrl} error={errors.videoUrl} hint="With a clip, the photo above is the cover shown before it plays." onChange={(videoUrl) => setV((x) => ({ ...x, videoUrl }))} onPoster={(src) => image({ src })} />
        {problem && <p role="alert" className="error">{problem}</p>}
      </form>
    </Modal>
  );
}
