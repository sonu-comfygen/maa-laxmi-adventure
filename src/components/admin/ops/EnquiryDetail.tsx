import { useState, type SubmitEvent } from 'react';
import { ENQUIRY_STATUS, ENQUIRY_STATUS_LABEL, TIME_LABEL, type EnquiryStatus } from '@/lib/constants';
import { KIND_LABEL } from '@/lib/admin-schemas';
import { send } from '@/lib/admin-api';
import { ApiFailure } from '@/lib/api-client';
import { dateTime, day } from '@/lib/format';
import type { EnquiryView } from '@/server/admin/ops';
import { Field, Panel, StatusPill, SubmitButton, toast } from '../ui';
import { ContactLinks, Facts, replyText } from './shared';

const MAIL: Record<string, string> = { sent: 'Sent to the team', skipped: 'Not set up', failed: 'Could not be sent' };
const label = (s: string) => ENQUIRY_STATUS_LABEL[s as EnquiryStatus] ?? s;

export default function EnquiryDetail({ initial }: { initial: EnquiryView }) {
  const [e, setE] = useState(initial);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [stale, setStale] = useState(false);
  const patch = async (action: string, body: { status?: EnquiryStatus; note?: string }, done: string) => {
    setBusy(action);
    try {
      setE(await send<EnquiryView>(`/api/admin/enquiries/${e.id}`, 'PATCH', { ...body, version: e.version }));
      if (body.note) setNote('');
      toast(done);
      if (body.status) document.dispatchEvent(new Event('admin:enquiries'));
    } catch (err) { if (err instanceof ApiFailure && err.code === 'conflict') setStale(true); else toast((err as Error).message, 'error'); }
    setBusy('');
  };
  const add = (ev: SubmitEvent) => { ev.preventDefault(); void patch('note', { note }, 'Note added'); };
  const link = (kind: string, x: { slug: string; name: string }) => (x.name ? <a className="alink" href={`/admin/enquiries?${kind}=${x.slug}`}>{x.name}</a> : '');
  return (
    <div className="space-y-5">
      {stale && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#eccb8f] bg-[#fdefd6] px-4 py-3 text-sm font-medium text-[#7a4300]"><span>Somebody else changed this enquiry while you had it open. Your change was not saved.{note && ' Copy your note first.'}</span><button type="button" className="abtn" onClick={() => location.reload()}>Load the latest</button></div>}
      <div className="flex flex-wrap items-center gap-3"><StatusPill status={e.status} /><span className="text-sm text-slate">{e.reference}, received {dateTime(e.createdAt)}</span><span className="flex-1 max-sm:hidden" /><ContactLinks phone={e.phone} name={e.name} text={replyText(e)} /></div>
      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr] lg:items-start">
        <div className="space-y-5">
          <Panel title="Request">
            <Facts className="grid-cols-2 lg:grid-cols-3" items={[
              ['Type', KIND_LABEL[e.kind]], ['Activity', link('activity', e.activity)], ['Package', link('package', e.package)], ['Wanted date', e.preferredDate && day(e.preferredDate, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })], ['Time', TIME_LABEL[e.preferredTime]], ['People', e.participants],
              ['Phone', <a className="alink" href={`tel:${e.phone}`}>{e.phone}</a>], ['Email', e.email && <a className="alink" href={`mailto:${e.email}`}>{e.email}</a>], ['Company or group', e.company], ['Sent from', e.page], ['Email alert', MAIL[e.notified] ?? ''],
            ]} />
            <h3 className="mt-5 text-xs text-slate">Message</h3>
            {e.message ? <p className="mt-1 rounded-lg bg-[#eef2f3] p-3 text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{e.message}</p> : <p className="mt-1 text-sm">No message was added.</p>}
          </Panel>
          <Panel title="Internal notes">
            <form onSubmit={add} className="space-y-2"><Field as="textarea" rows={2} label="Add a note" hint="Only staff can see notes." value={note} maxLength={2000} onChange={(ev) => setNote(ev.target.value)} /><SubmitButton busy={busy === 'note'} disabled={!note.trim() || Boolean(busy)} className="abtn">Add note</SubmitButton></form>
            {e.notes.length > 0 && <ul className="mt-5 divide-y divide-line border-t border-line text-sm">{[...e.notes].reverse().map((n) => <li key={n.at + n.text} className="py-3"><p className="leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{n.text}</p><p className="mt-1 text-xs text-slate [overflow-wrap:anywhere]">{dateTime(n.at)}, {n.by}</p></li>)}</ul>}
          </Panel>
        </div>
        <div className="max-lg:order-first lg:space-y-5">
          <Panel title="Status">
            <div role="group" aria-label="Change status" className="grid grid-cols-2 gap-2">{ENQUIRY_STATUS.map((s) => <button key={s} type="button" className="achip justify-center" disabled={Boolean(busy)} aria-pressed={e.status === s} onClick={() => e.status !== s && void patch(s, { status: s }, `Marked ${label(s).toLowerCase()}`)}>{label(s)}</button>)}</div>
            <p className="mt-3 text-xs leading-relaxed text-slate">The customer is not told about a change here. Mark it confirmed after you have agreed the date and price with them.</p>
          </Panel>
          <Panel title="History" className="max-lg:hidden"><History e={e} /></Panel>
        </div>
      </div>
      <Panel title="History" className="lg:hidden"><History e={e} /></Panel>
    </div>
  );
}
const History = ({ e }: { e: EnquiryView }) => (
  <ol className="space-y-3 text-sm">
    {[...e.history].reverse().map((h) => <li key={h.at}><p className="font-medium">{label(h.from)} to {label(h.to).toLowerCase()}</p><p className="text-xs text-slate [overflow-wrap:anywhere]">{dateTime(h.at)}, {h.by}</p></li>)}
    <li><p className="font-medium">Received from the website</p><p className="text-xs text-slate">{dateTime(e.createdAt)}</p></li>
  </ol>
);
