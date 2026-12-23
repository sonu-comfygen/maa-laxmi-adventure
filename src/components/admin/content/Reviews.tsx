import { useState } from 'react';
import { Plus } from 'lucide-react';
import { ConfirmButton, DataTable, Field, Modal, SearchInput, StatusPill, SubmitButton, attempt, fieldErrors, toast, useDebounced, useList, useQueryState, type Column } from '../ui';
import { send } from '@/lib/admin-api';
import { PhotoField, type Errors, type Img } from './kit';

type Row = { id: string; updatedAt: string; name: string; activity: string; rating: number; text: string; source: string; sourceUrl: string; date: string; photo: Img | null; status: 'pending' | 'published' | 'hidden' };
type Option = { slug: string; name: string };
type Form = { name: string; activity: string; rating: number; text: string; source: string; sourceUrl: string; date: string; photo: Img | null; status: Row['status']; genuine: boolean };
const BLANK: Form = { name: '', activity: '', rating: 0, text: '', source: '', sourceUrl: '', date: '', photo: null, status: 'pending', genuine: false };

export default function Reviews({ activities }: { activities: Option[] }) {
  const [f, setF, ready] = useQueryState({ q: '', status: '', page: '1' });
  const q = useDebounced(f.q);
  const list = useList<Row>(ready ? `/api/admin/reviews?${new URLSearchParams({ q, status: f.status, page: f.page })}` : '');
  const [editing, setEditing] = useState<Row | 'new' | null>(null);
  const setStatus = (r: Row, status: Row['status']) => attempt(async () => { await send(`/api/admin/reviews/${r.id}`, 'PATCH', { status, version: r.updatedAt }); list.reload(); }, status === 'published' ? 'Published' : 'Hidden from the site');
  const columns: Column<Row>[] = [
    { key: 'name', label: 'Reviewer', primary: true, render: (r) => <span className="font-semibold">{r.name}<span className="block text-xs font-normal text-slate">{activities.find((a) => a.slug === r.activity)?.name ?? 'Not about one activity'}</span></span> },
    { key: 'rating', label: 'Rating', render: (r) => `${r.rating} of 5` },
    { key: 'text', label: 'Review', className: 'md:max-w-md', render: (r) => <span className="line-clamp-2">{r.text}</span> },
    { key: 'source', label: 'Source', className: 'md:max-w-[14rem]', render: (r) => (r.sourceUrl ? <a className="alink" href={r.sourceUrl} target="_blank" rel="noopener noreferrer">{r.source}</a> : r.source) },
    { key: 'status', label: 'Status', render: (r) => <StatusPill status={r.status} /> },
  ];
  return (
    <div className="space-y-4">
      <p className="rounded-lg bg-[#e1edf4] px-4 py-3 text-sm leading-relaxed text-[#164b69]">Enter only genuine reviews from real customers, in their own words. Say where each one was written, so anybody can check it. Invented or edited reviews mislead customers and break consumer law.</p>
      <div className="flex flex-wrap gap-3">
        <div className="flex w-full sm:w-auto sm:min-w-60 sm:flex-1"><SearchInput label="Search reviews" value={f.q} onChange={(v) => setF({ q: v, page: '1' })} /></div>
        <select aria-label="Status" className="afield w-auto" value={f.status} onChange={(e) => setF({ status: e.target.value, page: '1' })}><option value="">All statuses</option><option value="pending">Pending</option><option value="published">Published</option><option value="hidden">Hidden</option></select>
        <button type="button" className="abtn abtn-primary" onClick={() => setEditing('new')}><Plus size={17} aria-hidden />Add review</button>
      </div>
      <DataTable caption="Reviews" columns={columns} list={list} rowKey={(r) => r.id} onPage={(p) => setF({ page: String(p) })} empty={f.q || f.status ? 'Nothing matches these filters.' : 'No reviews yet. The website hides its review section until one is published.'}
        actions={(r) => <>
          <button type="button" className="abtn" aria-label={`Edit review by ${r.name}`} onClick={() => setEditing(r)}>Edit</button>
          <button type="button" className="abtn" aria-label={`${r.status === 'published' ? 'Hide' : 'Publish'} review by ${r.name}`} onClick={() => setStatus(r, r.status === 'published' ? 'hidden' : 'published')}>{r.status === 'published' ? 'Hide' : 'Publish'}</button>
          <ConfirmButton title="Delete this review?" text="It is removed for good. To take it off the site and keep it, hide it instead." confirmLabel="Delete" ariaLabel={`Delete review by ${r.name}`} onConfirm={async () => { await send(`/api/admin/reviews/${r.id}`, 'DELETE'); toast('Deleted'); list.reload(); }}>Delete</ConfirmButton>
        </>} />
      {editing && <ReviewModal key={editing === 'new' ? 'new' : editing.id} row={editing === 'new' ? null : editing} activities={activities} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); }} />}
    </div>
  );
}
function ReviewModal({ row, activities, onClose, onSaved }: { row: Row | null; activities: Option[]; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState<Form>(row ? { name: row.name, activity: row.activity, rating: row.rating, text: row.text, source: row.source, sourceUrl: row.sourceUrl, date: row.date, photo: row.photo?.src ? row.photo : null, status: row.status, genuine: true } : BLANK);
  const [errors, setErrors] = useState<Errors>({});
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<Form>) => setV((x) => ({ ...x, ...p }));
  const save = async () => {
    setBusy(true); setErrors({}); setProblem('');
    const { genuine, ...body } = v;
    try {
      await (row ? send(`/api/admin/reviews/${row.id}`, 'PATCH', { ...body, version: row.updatedAt }) : send('/api/admin/reviews', 'POST', { ...body, confirmGenuine: genuine }));
      toast('Saved'); onSaved();
    } catch (e) { setErrors(fieldErrors(e)); setProblem((e as Error).message); setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={row ? 'Edit review' : 'Add a genuine review'} footer={<><button type="button" className="abtn" onClick={onClose}>Cancel</button><SubmitButton form="review-form" busy={busy}>Save</SubmitButton></>}>
      <form id="review-form" noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <Field label="Reviewer name" required maxLength={100} hint="As shown at the source." value={v.name} error={errors.name} onChange={(e) => set({ name: e.target.value })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field as="select" label="Activity" value={v.activity} error={errors.activity} onChange={(e) => set({ activity: e.target.value })}><option value="">Not about one activity</option>{activities.map((a) => <option key={a.slug} value={a.slug}>{a.name}</option>)}</Field>
          <Field as="select" label="Rating" required value={v.rating} error={errors.rating} onChange={(e) => set({ rating: Number(e.target.value) })}><option value={0}>Choose</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} of 5</option>)}</Field>
        </div>
        <Field as="textarea" label="Review text" required rows={6} maxLength={3000} hint="Copy it word for word." value={v.text} error={errors.text} onChange={(e) => set({ text: e.target.value })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Where it was written" required maxLength={80} hint="Shown beside the review." value={v.source} error={errors.source} onChange={(e) => set({ source: e.target.value })} />
          <Field label="Link to the review" type="url" maxLength={500} hint="So anybody can check it." value={v.sourceUrl} error={errors.sourceUrl} onChange={(e) => set({ sourceUrl: e.target.value })} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date of the review" type="date" value={v.date} error={errors.date} onChange={(e) => set({ date: e.target.value })} />
          <Field as="select" label="Status" value={v.status} onChange={(e) => set({ status: e.target.value as Form['status'] })}><option value="pending">Pending</option><option value="published">Published</option><option value="hidden">Hidden</option></Field>
        </div>
        <PhotoField name="photo" title="Reviewer's photo (optional)" value={v.photo} errors={errors} onChange={(photo) => set({ photo })} />
        {!row && <div><label className="flex min-h-11 items-start gap-3 text-sm font-semibold"><input type="checkbox" className="mt-0.5 size-5 accent-teal-mid" checked={v.genuine} onChange={(e) => set({ genuine: e.target.checked })} />A real customer wrote this review, in these words, and it can be checked where stated above.</label>{errors.confirmGenuine && <p className="error">Confirm that this is a genuine review</p>}</div>}
        {problem && <p role="alert" className="error">{problem}</p>}
      </form>
    </Modal>
  );
}
