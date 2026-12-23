import { Download } from 'lucide-react';
import { ENQUIRY_STATUS, ENQUIRY_STATUS_LABEL, ENQUIRY_KINDS } from '@/lib/constants';
import { KIND_LABEL } from '@/lib/admin-schemas';
import { dateTime, day } from '@/lib/format';
import type { EnquiryView } from '@/server/admin/ops';
import { DataTable, SearchInput, StatusPill, useDebounced, useList, useQueryState, type Column } from '../ui';
import { ContactLinks, DateRange, query, replyText } from './shared';

const cols: Column<EnquiryView>[] = [
  { key: 'name', label: 'Name', primary: true, render: (e) => <>{e.name}<span className="block text-xs font-normal text-slate">{e.reference}</span></> },
  { key: 'about', label: 'About', render: (e) => <>{e.about}{e.company && <span className="block text-xs text-slate">{e.company}</span>}</> },
  { key: 'date', label: 'Wants', render: (e) => (e.preferredDate ? <span className="whitespace-nowrap">{day(e.preferredDate)}</span> : <span className="text-slate">No date</span>) },
  { key: 'people', label: 'People', align: 'right', render: (e) => e.participants },
  { key: 'phone', label: 'Phone', render: (e) => <span className="whitespace-nowrap">{e.phone}</span> },
  { key: 'at', label: 'Received', render: (e) => <span className="@4xl:inline-block @4xl:min-w-28">{dateTime(e.createdAt)}</span> },
  { key: 'status', label: 'Status', render: (e) => <StatusPill status={e.status} /> },
];
const NONE = { q: '', status: '', kind: '', activity: '', package: '', by: 'received', from: '', to: '', page: '1' };

export default function Enquiries({ activities }: { activities: { slug: string; name: string }[] }) {
  const [f, set, ready] = useQueryState(NONE);
  const q = useDebounced(f.q);
  const list = useList<EnquiryView>(ready ? `/api/admin/enquiries?${query({ ...f, q })}` : '');
  const change = (p: Partial<typeof NONE>) => set({ ...p, page: '1' });
  const filtered = Object.entries(f).some(([k, v]) => k !== 'page' && k !== 'by' && v);
  return <>
    <div className="mb-3 flex flex-wrap items-start justify-between gap-2"><div role="group" aria-label="Status" className="flex flex-wrap gap-2">{(['', ...ENQUIRY_STATUS] as const).map((s) => <button key={s} type="button" className="achip" aria-pressed={f.status === s} onClick={() => change({ status: s })}>{s ? ENQUIRY_STATUS_LABEL[s] : 'All'}</button>)}</div><a className="abtn" href={`/api/admin/enquiries/export?${query({ ...f, q: f.q, page: 1 })}`} download data-astro-prefetch="false"><Download size={16} aria-hidden />Export CSV</a></div>
    <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
      <div className="col-span-2 flex min-w-0 flex-1 sm:min-w-60"><SearchInput label="Search enquiries" placeholder="Name, phone, reference or message" value={f.q} onChange={(v) => change({ q: v })} /></div>
      <select aria-label="Activity" className="afield sm:w-44" value={f.activity} onChange={(e) => change({ activity: e.target.value })}><option value="">Any activity</option>{activities.map((a) => <option key={a.slug} value={a.slug}>{a.name}</option>)}</select>
      <select aria-label="Type" className="afield sm:w-40" value={f.kind} onChange={(e) => change({ kind: e.target.value })}><option value="">Any type</option>{ENQUIRY_KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select>
      <select aria-label="Date to filter by" className="afield max-sm:col-span-2 sm:w-40" value={f.by} onChange={(e) => change({ by: e.target.value })}><option value="received">Received</option><option value="visit">Wanted date</option></select>
      <div className="max-sm:col-span-2"><DateRange label={f.by === 'visit' ? 'Wanted date' : 'Received'} from={f.from} to={f.to} onChange={change} /></div>
    </div>
    {(f.package || filtered) && <p className="mb-3 flex flex-wrap items-center gap-x-3 text-sm text-slate">{f.package && <span>Package: <strong className="text-ink">{list.items[0]?.package.name || f.package}</strong></span>}{filtered && <button type="button" className="alink min-h-11" onClick={() => set(NONE)}>Clear all filters</button>}</p>}
    <DataTable caption="Enquiries" columns={cols} list={list} rowKey={(e) => e.id} href={(e) => `/admin/enquiries/${e.id}`} onPage={(p) => set({ page: String(p) })}
      empty={filtered ? 'No enquiries match these filters.' : 'No enquiries yet. Messages sent from the website appear here.'} actions={(e) => <ContactLinks compact phone={e.phone} name={e.name} text={replyText(e)} />} />
  </>;
}
