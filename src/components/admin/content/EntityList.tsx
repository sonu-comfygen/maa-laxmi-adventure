import { useState } from 'react';
import { ExternalLink, Plus } from 'lucide-react';
import { navigate } from 'astro:transitions/client';
import { ConfirmButton, DataTable, Field, Modal, SearchInput, StatusPill, SubmitButton, fieldErrors, toast, useDebounced, useList, useQueryState, type Column } from '../ui';
import { send } from '@/lib/admin-api';
import { inr } from '@/lib/format';
import { CATEGORIES, CATEGORY_LABEL, type Category } from '@/lib/constants';
import { thumb, type Errors, type Img } from './kit';
import { KIND, slugify, type Kind, type Status } from './entity';

type Row = { id: string; slug: string; name: string; status: Status; hero?: Img | null; order: number; category?: Category; activities?: string[]; duration?: string; pricePaise?: number | null; featured?: boolean };

export default function EntityList({ kind }: { kind: Kind }) {
  const k = KIND[kind];
  const [f, setF, ready] = useQueryState({ q: '', status: '', page: '1' });
  const q = useDebounced(f.q);
  const list = useList<Row>(ready ? `/api/admin/${kind}?${new URLSearchParams({ q, status: f.status, page: f.page })}` : '');
  const [creating, setCreating] = useState(false);
  const columns: Column<Row>[] = [
    { key: 'name', label: 'Name', primary: true, render: (r) => <span className="flex items-center gap-3"><span className="aspect-[4/3] w-16 shrink-0 overflow-hidden rounded-md bg-[#edf2f2]">{r.hero?.src && <img src={thumb(r.hero.src)} alt="" loading="lazy" className="h-full w-full object-cover" style={{ objectPosition: r.hero.position }} />}</span><span>{r.name}<span className="block text-xs font-normal text-slate">/{kind}/{r.slug}</span></span></span> },
    kind === 'activities' ? { key: 'category', label: 'Category', render: (r) => (r.category ? CATEGORY_LABEL[r.category] : '') } : { key: 'activities', label: 'Activities', render: (r) => r.activities?.length ?? 0 },
    { key: 'duration', label: 'Duration', render: (r) => r.duration || <span className="text-slate">Not set</span> },
    { key: 'price', label: 'Price', align: 'right', render: (r) => (r.pricePaise ? inr(r.pricePaise) : <span className="text-slate">On request</span>) },
    { key: 'featured', label: 'Featured', render: (r) => (r.featured ? 'Yes' : <span className="text-slate">No</span>) },
    { key: 'order', label: 'Position', align: 'right', render: (r) => r.order },
    { key: 'status', label: 'Status', render: (r) => <StatusPill status={r.status} /> },
  ];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="flex w-full sm:w-auto sm:min-w-60 sm:flex-1"><SearchInput label={`Search ${k.title.toLowerCase()}`} value={f.q} onChange={(v) => setF({ q: v, page: '1' })} /></div>
        <select aria-label="Status" className="afield w-auto max-sm:flex-1" value={f.status} onChange={(e) => setF({ status: e.target.value, page: '1' })}><option value="">All statuses</option><option value="published">Published</option><option value="draft">Draft</option><option value="archived">Archived</option></select>
        <button type="button" className="abtn abtn-primary" onClick={() => setCreating(true)}><Plus size={17} aria-hidden />New {k.one}</button>
      </div>
      <DataTable caption={k.title} columns={columns} list={list} rowKey={(r) => r.id} href={(r) => `/admin/${kind}/${r.id}`} onPage={(p) => setF({ page: String(p) })}
        empty={f.q || f.status ? 'Nothing matches these filters.' : `No ${k.title.toLowerCase()} yet. Create the first one; it stays a draft until you publish it.`}
        actions={(r) => <>
          <a className="abtn" href={`/admin/${kind}/${r.id}`} aria-label={`Edit ${r.name}`}>Edit</a>
          {r.status === 'published' ? <a className="aicon" href={`/${kind}/${r.slug}`} target="_blank" rel="noopener" aria-label={`Open ${r.name} on the site`}><ExternalLink size={17} /></a> : <span className="w-11 max-sm:hidden" />}
        </>} />
      <CreateModal kind={kind} open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}

export function DeleteButton({ kind, id, name, onDone }: { kind: Kind; id: string; name: string; onDone: () => void }) {
  return <ConfirmButton title={`Delete ${name} for good?`} confirmLabel="Delete for good" text={`This cannot be undone. ${kind === 'activities' ? 'It is also taken out of every package that lists it. ' : ''}Enquiries about it are kept. If you may offer it again, archive it instead.`}
    onConfirm={async () => { await send(`/api/admin/${kind}/${id}`, 'DELETE'); toast('Deleted'); onDone(); }}>Delete</ConfirmButton>;
}

function CreateModal({ kind, open, onClose }: { kind: Kind; open: boolean; onClose: () => void }) {
  const [v, setV] = useState({ name: '', slug: '', category: '' });
  const [touched, setTouched] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));
  const save = async () => {
    setBusy(true); setErrors({}); setProblem('');
    try {
      const r = await send<{ id: string }>(`/api/admin/${kind}`, 'POST', { name: v.name, slug: v.slug, ...(kind === 'activities' ? { category: v.category } : {}) });
      await navigate(`/admin/${kind}/${r.id}`);
    } catch (e) { setErrors(fieldErrors(e)); setProblem((e as Error).message); setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={`New ${KIND[kind].one}`} footer={<><button type="button" className="abtn" onClick={onClose}>Cancel</button><SubmitButton form="create-entity" busy={busy}>Create draft</SubmitButton></>}>
      <form id="create-entity" noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <Field label="Name" required value={v.name} error={errors.name} maxLength={120} onChange={(e) => set({ name: e.target.value, ...(touched ? {} : { slug: slugify(e.target.value) }) })} />
        <Field label="Web address" required value={v.slug} error={errors.slug} maxLength={80} hint={`/${kind}/${v.slug || 'name'}`} onChange={(e) => { setTouched(true); set({ slug: e.target.value }); }} />
        {kind === 'activities' && <Field as="select" label="Category" required value={v.category} error={errors.category} onChange={(e) => set({ category: e.target.value })}><option value="">Choose</option>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}</Field>}
        {problem && <p role="alert" className="error">{problem}</p>}
      </form>
    </Modal>
  );
}
