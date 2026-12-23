import { dateTime } from '@/lib/format';
import type { AuditRow } from '@/server/admin/ops';
import { DataTable, SearchInput, useDebounced, useList, useQueryState, type Column } from '../ui';
import { DateRange, Filters, query } from './shared';

const words = (s: string) => { const t = s.replace(/[._]/g, ' '); return t.charAt(0).toUpperCase() + t.slice(1); };
/** Records that have their own page. */
const LINKED: Record<string, string> = { activity: 'activities', package: 'packages', enquiry: 'enquiries' };
const cols: Column<AuditRow>[] = [
  { key: 'action', label: 'Action', primary: true, render: (r) => <span className="font-semibold">{words(r.action)}</span> },
  { key: 'at', label: 'When', render: (r) => <span className="@4xl:whitespace-nowrap">{dateTime(r.at)}</span> },
  { key: 'actor', label: 'Who', render: (r) => r.actor },
  { key: 'entity', label: 'Record', render: (r) => (LINKED[r.entity] && r.entityId && !r.action.endsWith('.delete') ? <a className="alink inline-flex min-h-11 items-center" href={`/admin/${LINKED[r.entity]}/${r.entityId}`}>{words(r.entity)}</a> : <><span className="capitalize">{r.entity}</span><span className="block text-xs text-slate [overflow-wrap:anywhere]">{r.entityId}</span></>) },
  { key: 'detail', label: 'Detail', className: '@4xl:max-w-sm', render: (r) => (r.detail.length > 120 ? <details className="text-xs"><summary className="py-1 font-semibold">Show</summary><code className="[overflow-wrap:anywhere]">{r.detail}</code></details> : <code className="text-xs [overflow-wrap:anywhere]">{r.detail}</code>) },
  { key: 'ip', label: 'IP address', render: (r) => <span className="text-xs text-slate">{r.ip}</span> },
];
export default function Audit({ entities }: { entities: string[] }) {
  const [f, set, ready] = useQueryState({ q: '', entity: '', from: '', to: '', page: '1' });
  const q = useDebounced(f.q);
  const list = useList<AuditRow>(ready ? `/api/admin/audit?${query({ ...f, q })}` : '');
  return <>
    <Filters>
      <div className="flex min-w-0 flex-1 sm:min-w-64"><SearchInput label="Search by person, action or record" placeholder="Person, action or record" value={f.q} onChange={(v) => set({ q: v, page: '1' })} /></div>
      <select aria-label="Record type" className="afield capitalize sm:w-44" value={f.entity} onChange={(e) => set({ entity: e.target.value, page: '1' })}><option value="">All records</option>{entities.map((e) => <option key={e} value={e}>{e}</option>)}</select>
      <DateRange label="Date" from={f.from} to={f.to} onChange={(p) => set({ ...p, page: '1' })} />
    </Filters>
    <DataTable caption="Audit log" columns={cols} list={list} rowKey={(r) => r.id} onPage={(p) => set({ page: String(p) })} empty="No entries match." />
  </>;
}
