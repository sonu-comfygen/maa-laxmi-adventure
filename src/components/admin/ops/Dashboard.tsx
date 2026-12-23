import { ArrowRight } from 'lucide-react';
import { day } from '@/lib/format';
import type { Performance, Stats } from '@/server/admin/ops';
import { Panel, StatusPill } from '../ui';
import { ChartPanel, ColumnChart, PairBars } from './Charts';

const n = (v: number) => v.toLocaleString('en-IN');
/** Short, because the list shows only the newest. */
const when = (d: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(d));
const plural = (v: number, one: string, many: string) => `${n(v)} ${v === 1 ? one : many}`;

function Tile({ label, value, note, href }: { label: string; value: number; note?: string; href?: string }) {
  const body = <><span className="block text-sm text-slate">{label}</span><span className="mt-1 block text-[1.8rem] leading-tight font-semibold tracking-tight">{n(value)}</span>{note && <span className="mt-1 block text-xs leading-relaxed text-slate">{note}</span>}</>;
  return href ? <a href={href} className="apanel block p-4 transition-colors hover:border-teal sm:p-5">{body}</a> : <div className="apanel p-4 sm:p-5">{body}</div>;
}
const PerformancePanel = ({ title, sub, rows, field, empty }: { title: string; sub: string; rows: Performance[]; field: 'activity' | 'package'; empty: string }) => (
  <ChartPanel title={title} sub={sub} head={['Name', 'Enquiries', 'Confirmed']} table={rows.map((r) => [r.name, r.enquiries, r.confirmed])} empty={empty}><PairBars rows={rows} href={(r) => `/admin/enquiries?${field}=${r.slug}`} /></ChartPanel>
);

export default function Dashboard({ data }: { data: Stats }) {
  const { enquiries: e, content: c } = data;
  const site = [
    { label: 'Activities', value: c.activities, note: c.activityDrafts ? `${plural(c.activityDrafts, 'draft', 'drafts')} not on the site` : 'On the site', href: '/admin/activities' },
    { label: 'Packages', value: c.packages, note: c.packageDrafts ? `${plural(c.packageDrafts, 'draft', 'drafts')} not on the site` : 'On the site', href: '/admin/packages' },
    { label: 'Gallery items', value: c.photos, note: 'On the site', href: '/admin/gallery' },
    { label: 'Reviews', value: c.reviews, note: c.reviewsPending ? `${n(c.reviewsPending)} waiting to be published` : c.reviews ? 'On the site' : 'None published yet', href: '/admin/reviews' },
  ];
  const content = <section aria-labelledby="site" className="space-y-3"><h2 id="site" className="text-base font-bold">On the website</h2><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{site.map((t) => <Tile key={t.label} {...t} />)}</div></section>;
  if (!e) return content;
  const more = e.thisMonth - e.lastMonthToDate;
  const change = !e.lastMonth ? 'None last month' : `${more === 0 ? 'Same as' : `${n(Math.abs(more))} ${more > 0 ? 'more' : 'fewer'} than`} last month by this day (${n(e.lastMonth)} in the whole month)`;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="New" value={e.new} note={e.new ? 'Waiting for a first reply' : 'Everyone has been answered'} href="/admin/enquiries?status=new" />
        <Tile label="This month" value={e.thisMonth} note={change} />
        <Tile label="Confirmed" value={e.confirmed} note={e.completed ? `Still to come. ${n(e.completed)} more completed` : 'Agreed with the customer'} href="/admin/enquiries?status=confirmed" />
        <Tile label="Total enquiries" value={e.total} note="Since the start" href="/admin/enquiries" />
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.15fr_1fr]">
        <Panel title="Latest enquiries" flush className="min-w-0" actions={e.total > 0 && <a href="/admin/enquiries" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-slate hover:text-ink">All enquiries<ArrowRight size={15} aria-hidden /></a>}>
          {!e.latest.length ? <p className="px-5 pt-2 pb-6 text-sm leading-relaxed text-slate">No enquiries yet. When somebody sends the form on the website, it appears here with their phone number.</p> :
            <ul className="mt-2 divide-y divide-line border-t border-line">{e.latest.map((q) => <li key={q.id}><a href={`/admin/enquiries/${q.id}`} className="flex items-center gap-4 px-5 py-3 text-sm hover:bg-[#f6f9f9]">
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{q.name}</span><span className="block truncate text-slate">{q.about}{q.preferredDate && `, ${day(q.preferredDate, { day: 'numeric', month: 'short' })}`}, {plural(q.participants, 'person', 'people')}</span></span>
              <span className="shrink-0 text-right"><StatusPill status={q.status} /><span className="mt-1 block text-xs text-slate">{when(q.createdAt)}</span></span></a></li>)}</ul>}
        </Panel>
        <ChartPanel title="Enquiries by month" className="min-w-0" sub="Last 12 months, by the date they arrived" head={['Month', 'Enquiries']} table={e.months.map((m) => [m.label, m.value])} empty="No enquiries in the last 12 months.">
          <ColumnChart data={e.months} format={(v) => plural(v, 'enquiry', 'enquiries')} axis={n} whole summary={`Enquiries by month for the last 12 months. This month: ${e.thisMonth}. Last month: ${e.lastMonth}.`} /></ChartPanel>
      </div>
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <PerformancePanel title="Activity performance" field="activity" rows={e.activities} sub="Enquiries received and how many were confirmed or completed" empty="Shows which activities people ask about, once the first enquiries arrive." />
        <PerformancePanel title="Package performance" field="package" rows={e.packages} sub="The same for packages" empty="Shows which packages people ask about, once the first enquiries arrive." />
      </div>
      {content}
    </div>
  );
}
