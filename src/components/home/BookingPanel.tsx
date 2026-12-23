/** Frosted folder-tab panel over the hero. Step 1: what, when, how many. Step 2: name and phone. Then the reference, or WhatsApp if there is no database. */
import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowRight, Building2, CalendarDays, ChevronDown, Check, LoaderCircle, Minus, MountainSnow, Pencil, Plus, UserRound, UsersRound, X } from 'lucide-react';
import type { EnquiryInput, EnquiryResponse } from '@/lib/api-types';
import { ApiFailure, call } from '@/lib/api-client';
import { MAX_PARTICIPANTS } from '@/lib/constants';
import { day } from '@/lib/format';
import { waLink } from '@/lib/whatsapp';
import { Calendar, quickDays } from '@/components/site/Calendar';
import { SeasonNote } from '@/components/site/SeasonNote';
import './booking-panel.css';

type Choice = { slug: string; name: string; tagline: string; photo?: string; position?: string };
interface Props { activities: Choice[]; whatsapp: string; phone: string; phoneLabel: string; /** Today in India, from the server. */ today: string }
type Kind = 'activity' | 'group';
type Errors = Partial<Record<'activity' | 'preferredDate' | 'participants' | 'company' | 'name' | 'phone', string>>;
const PHONE = /^(\+\d{8,15}|0?[6-9]\d{9})$/;

/** Opens towards the side with more room. On phones it is a bottom sheet (CSS). */
function Pop({ open, onClose, label, wide, children }: { open: boolean; onClose: (refocus: boolean) => void; label: string; wide?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [up, setUp] = useState(true);
  useEffect(() => {
    if (!open) return;
    const host = ref.current?.parentElement;
    if (!host) return;
    const r = host.getBoundingClientRect();
    setUp(r.top - 90 > innerHeight - r.bottom);
    const away = (e: PointerEvent) => { if (!host.contains(e.target as Node)) onClose(false); };
    const out = (e: FocusEvent) => { if (e.relatedTarget && !host.contains(e.relatedTarget as Node)) onClose(false); };
    document.addEventListener('pointerdown', away);
    host.addEventListener('focusout', out);
    return () => { document.removeEventListener('pointerdown', away); host.removeEventListener('focusout', out); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div ref={ref}>
      <div className="bp-veil" onClick={() => onClose(true)} />
      <div className={`bp-pop ${up ? 'up' : 'down'} ${wide ? 'wide' : ''}`}>
        <div className="bp-pop-head"><b>{label}</b><button type="button" aria-label="Close" onClick={() => onClose(true)}><X size={22} aria-hidden /></button></div>
        {children}
      </div>
    </div>
  );
}

function ActivityField({ items, value, onChange, optional, error }: { items: Choice[]; value: string; onChange: (v: string) => void; optional: boolean; error?: string }) {
  const id = useId(), [open, setOpen] = useState(false), [at, setAt] = useState(0);
  const button = useRef<HTMLButtonElement>(null), list = useRef<HTMLUListElement>(null);
  const all: Choice[] = optional ? [{ slug: '', name: 'Not sure yet', tagline: 'Help us choose' }, ...items] : items;
  const chosen = all.find((a) => a.slug === value);
  const close = useCallback((refocus: boolean) => { setOpen(false); if (refocus) button.current?.focus(); }, []);
  const show = () => { setAt(Math.max(0, all.findIndex((a) => a.slug === value))); setOpen(true); };
  useEffect(() => { if (open) list.current?.focus({ preventScroll: true }); }, [open]);
  useEffect(() => { if (open) list.current?.children[at]?.scrollIntoView({ block: 'nearest' }); }, [open, at]);
  const pick = (i: number) => { onChange(all[i]!.slug); close(true); };
  const keys = (e: KeyboardEvent) => {
    const n = all.length;
    const to = { ArrowDown: Math.min(at + 1, n - 1), ArrowUp: Math.max(at - 1, 0), Home: 0, End: n - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); setAt(to); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(at); }
    else if (e.key === 'Escape') { e.preventDefault(); close(true); }
    else if (e.key === 'Tab') close(false);
    else if (e.key.length === 1) { const i = all.findIndex((a) => a.name.toLowerCase().startsWith(e.key.toLowerCase())); if (i >= 0) setAt(i); }
  };
  return (
    <div className="bp-cell act">
      <button ref={button} type="button" className="bp-field" id={`${id}b`} aria-haspopup="listbox" aria-expanded={open} aria-labelledby={`${id}l ${id}v`} aria-invalid={!!error} aria-describedby={error ? `${id}e` : undefined}
        onClick={() => (open ? close(true) : show())} onKeyDown={(e) => { if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); show(); } }}>
        <MountainSnow className="ic" strokeWidth={1.75} aria-hidden />
        <span><small id={`${id}l`}>{optional ? 'Activity (optional)' : 'Select activity'}</small><b id={`${id}v`}>{chosen?.name ?? 'Choose one'}</b></span>
        <ChevronDown size={19} className="chev" aria-hidden />
      </button>
      {error && <p className="bp-err" id={`${id}e`}>{error}</p>}
      <Pop open={open} onClose={close} label="Select activity">
        <ul ref={list} className="bp-list" role="listbox" tabIndex={-1} aria-label="Activities" aria-activedescendant={`${id}o${at}`} onKeyDown={keys}>
          {all.map((a, i) => (
            <li key={a.slug} id={`${id}o${i}`} role="option" aria-selected={a.slug === value} className={i === at ? 'at' : ''} onPointerMove={() => setAt(i)} onClick={() => pick(i)}>
              <span className="pic">{a.photo ? <img src={a.photo} alt="" loading="lazy" style={{ objectPosition: a.position }} /> : <MountainSnow size={22} aria-hidden />}</span>
              <span><b>{a.name}</b><small>{a.tagline}</small></span>
              {a.slug === value && <Check size={19} aria-hidden />}
            </li>
          ))}
        </ul>
      </Pop>
    </div>
  );
}

function DateField({ value, onChange, today, error, openRef, note }: { note: ReactNode; value: string; onChange: (v: string) => void; today: string; error?: string; openRef: { current: (() => void) | null } }) {
  const id = useId(), [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback((refocus: boolean) => { setOpen(false); if (refocus) button.current?.focus(); }, []);
  const show = useCallback(() => setOpen(true), []);
  useEffect(() => { openRef.current = show; }, [show, openRef]);
  const pick = (v: string) => { onChange(v); close(true); };
  return (
    <div className="bp-cell date" onKeyDown={(e) => { if (open && e.key === 'Escape') { e.preventDefault(); close(true); } }}>
      <button ref={button} type="button" className="bp-field" aria-haspopup="dialog" aria-expanded={open} aria-labelledby={`${id}l ${id}v`} aria-invalid={!!error} aria-describedby={error ? `${id}e` : undefined} onClick={() => (open ? close(true) : show())}>
        <CalendarDays className="ic" strokeWidth={1.75} aria-hidden />
        <span><small id={`${id}l`}>Preferred date</small><b id={`${id}v`}>{value ? day(value, { weekday: 'short', day: 'numeric', month: 'short' }) : 'Select date'}</b></span>
        <ChevronDown size={19} className="chev" aria-hidden />
      </button>
      {error && <p className="bp-err" id={`${id}e`}>{error}</p>}
      {note}
      <Pop open={open} onClose={close} label="Preferred date" wide>
        <div role="dialog" aria-label="Choose a date">
          <div className="bp-quick">{quickDays(today).map((q) => <button key={q.label} type="button" aria-pressed={value === q.date} onClick={() => pick(q.date)}>{q.label}<small>{day(q.date, { day: 'numeric', month: 'short' })}</small></button>)}</div>
          <Calendar value={value} today={today} onChange={pick} autoFocus />
        </div>
      </Pop>
    </div>
  );
}

function PeopleField({ value, onChange, error }: { value: number; onChange: (v: number) => void; error?: string }) {
  const id = useId();
  return (
    <div className="bp-cell people">
      <div className="bp-field" data-invalid={error ? '' : undefined}>
        <UsersRound className="ic" strokeWidth={1.75} aria-hidden />
        <span><label htmlFor={id}>Participants</label><input id={id} inputMode="numeric" autoComplete="off" value={value || ''} aria-invalid={!!error} aria-describedby={error ? `${id}e` : undefined} onChange={(e) => onChange(Math.min(MAX_PARTICIPANTS, Number(e.target.value.replace(/\D/g, '')) || 0))} /></span>
        <div className="step"><button type="button" aria-label="Fewer people" disabled={value <= 1} onClick={() => onChange(value - 1)}><Minus size={18} aria-hidden /></button><button type="button" aria-label="More people" disabled={value >= MAX_PARTICIPANTS} onClick={() => onChange(value + 1)}><Plus size={18} aria-hidden /></button></div>
      </div>
      {error && <p className="bp-err" id={`${id}e`}>{error}</p>}
    </div>
  );
}

function TextField({ label, icon, error, ...rest }: { label: string; icon: ReactNode; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className="bp-cell text">
      <div className="bp-field" data-invalid={error ? '' : undefined}>{icon}<span><label htmlFor={id}>{label}</label><input id={id} {...rest} aria-invalid={!!error} aria-describedby={error ? `${id}e` : undefined} /></span></div>
      {error && <p className="bp-err" id={`${id}e`}>{error}</p>}
    </div>
  );
}

const Wa = () => <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M17.500 14.400c-.3-.2-1.800-.9-2-1-.3-.1-.5-.2-.7.1l-1 1.200c-.1.2-.3.2-.6.1a8.200 8.200 0 0 1-4-3.500c-.3-.5.3-.5.8-1.600.1-.2 0-.4 0-.5l-1-2.200c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.500s1.100 2.900 1.200 3.100c.2.2 2.100 3.200 5.100 4.500 1.900.8 2.600.9 3.600.7.600-.1 1.800-.7 2-1.400.3-.7.3-1.300.2-1.400 0-.2-.2-.2-.5-.4M12 21.800a9.900 9.900 0 0 1-5-1.400l-.4-.2-3.700 1 1-3.600-.2-.4A9.900 9.900 0 1 1 12 21.800M20.500 3.500A11.9 11.9 0 0 0 1.800 17.800L.1 24l6.300-1.700A11.9 11.9 0 0 0 20.500 3.500" /></svg>;

export default function BookingPanel({ activities, whatsapp, phone, phoneLabel, today }: Props) {
  const uid = useId();
  const [kind, setKind] = useState<Kind>('activity');
  const [step, setStep] = useState<'pick' | 'who' | 'sent' | 'offline'>('pick');
  const [activity, setActivity] = useState(activities[0]?.slug ?? ''), [groupActivity, setGroupActivity] = useState('');
  const [date, setDate] = useState(''), [people, setPeople] = useState(2), [groupPeople, setGroupPeople] = useState(15), [company, setCompany] = useState('');
  const [name, setName] = useState(''), [tel, setTel] = useState(''), [trap, setTrap] = useState('');
  const [errors, setErrors] = useState<Errors>({}), [failure, setFailure] = useState(''), [busy, setBusy] = useState(false), [reference, setReference] = useState('');
  const form = useRef<HTMLFormElement>(null), openDate = useRef<(() => void) | null>(null), tabs = useRef<(HTMLButtonElement | null)[]>([]), moved = useRef(false);

  const group = kind === 'group', slug = group ? groupActivity : activity, count = group ? groupPeople : people;
  const chosen = activities.find((a) => a.slug === slug);
  const clear = (k: keyof Errors) => setErrors((e) => (e[k] ? { ...e, [k]: undefined } : e));
  // When the step changes, focus follows, so keyboard and screen reader users are not left behind.
  useEffect(() => { if (!moved.current) return; moved.current = false; form.current?.querySelector<HTMLElement>(step === 'who' ? '.text input' : step === 'pick' ? '.bp-field' : '[data-result]')?.focus({ preventScroll: innerWidth > 700 }); }, [step]);
  const goTo = (s: typeof step) => { moved.current = true; setStep(s); };
  const toError = () => requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());

  const wa = waLink(whatsapp, { subject: chosen?.name ?? (group ? 'a group booking' : undefined), date: date || undefined, participants: count || undefined, name: name.trim() || undefined, company: group ? company.trim() || undefined : undefined, reference: reference || undefined });
  const switchTo = (k: Kind) => { if (k === kind) return; setKind(k); setErrors({}); setFailure(''); setReference(''); setStep('pick'); };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const bad: Errors = {};
    if (!group && !slug) bad.activity = 'Choose an activity';
    if (!date) bad.preferredDate = 'Choose a date';
    if (!count) bad.participants = 'Enter the number of people';
    if (step === 'pick') {
      setErrors(bad);
      if (bad.preferredDate && !bad.activity && !bad.participants) openDate.current?.(); else if (Object.keys(bad).length) toError(); else goTo('who');
      return;
    }
    if (name.trim().length < 2) bad.name = 'Enter your full name';
    if (!PHONE.test(tel.replace(/[\s().-]/g, ''))) bad.phone = 'Enter a 10-digit mobile number';
    setErrors(bad); setFailure('');
    if (Object.keys(bad).length) { toError(); return; }
    setBusy(true);
    const body: EnquiryInput = { kind, name: name.trim(), phone: tel, activity: slug || undefined, company: group ? company.trim() || undefined : undefined, preferredDate: date, participants: count, page: location.pathname, website: trap };
    try {
      const r = await call<EnquiryResponse>('/api/enquiries', { body });
      setReference(r.reference); goTo('sent');
    } catch (err) {
      if (err instanceof ApiFailure && err.code === 'offline') goTo('offline');
      else if (err instanceof ApiFailure && Object.keys(err.fields).length) {
        const f = err.fields as Errors; setErrors(f);
        if (!f.name && !f.phone) goTo('pick');
        toError();
      } else setFailure(err instanceof ApiFailure ? err.message : 'Something went wrong. Please try again.');
    } finally { setBusy(false); }
  }

  const tab = (k: Kind, i: number, icon: ReactNode, label: ReactNode) => (
    <button ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`${uid}t${i}`} aria-selected={kind === k} aria-controls={`${uid}p`} tabIndex={kind === k ? 0 : -1} onClick={() => switchTo(k)}
      onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const n = i ? 0 : 1; switchTo(n ? 'group' : 'activity'); tabs.current[n]?.focus(); } }}>{icon}<span>{label}</span></button>
  );

  return (
    <div className="bp" data-kind={kind}>
      <div className="bp-glass" aria-hidden="true" />
      <div role="tablist" aria-label="Type of booking" className="bp-tabs">
        <i className="bp-tab-bg" aria-hidden="true" />
        {tab('activity', 0, <UserRound size={22} strokeWidth={1.9} aria-hidden />, <>Book an Activity</>)}
        {tab('group', 1, <UsersRound size={22} strokeWidth={1.9} aria-hidden />, <>Group<span className="bp-long"> / Corporate</span><span className="bp-longer"> Booking</span></>)}
      </div>
      <div id={`${uid}p`} role="tabpanel" aria-labelledby={`${uid}t${group ? 1 : 0}`}><form ref={form} className="bp-body" action="/book" method="get" noValidate onSubmit={submit}>
        <input type="hidden" name="kind" value={kind} /><input type="hidden" name="activity" value={slug} /><input type="hidden" name="date" value={date} /><input type="hidden" name="participants" value={count} />
        <div className="bp-trap" aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} /></label></div>
        {step === 'pick' && (
          <div className={`bp-row ${group ? 'five' : 'four'}`} key={kind}>
            <ActivityField items={activities} value={slug} optional={group} error={errors.activity} onChange={(v) => { if (group) setGroupActivity(v); else setActivity(v); clear('activity'); }} />
            {group && <TextField label="Company or group" icon={<Building2 className="ic" strokeWidth={1.75} aria-hidden />} placeholder="Name" maxLength={120} autoComplete="organization" value={company} onChange={(e) => setCompany(e.target.value)} error={errors.company} />}
            <DateField note={<SeasonNote className="bp-season" slugs={slug ? [slug] : []} date={date} camping={activities.some((a) => a.slug === 'camping')} />} value={date} today={today} openRef={openDate} error={errors.preferredDate} onChange={(v) => { setDate(v); clear('preferredDate'); }} />
            <PeopleField value={count} error={errors.participants} onChange={(v) => { if (group) setGroupPeople(v); else setPeople(v); clear('participants'); }} />
            <button type="submit" className="btn btn-primary bp-go">Find Your Adventure <ArrowRight size={19} className="arrow" aria-hidden /></button>
            <p className="bp-note"><b>Step 1 of 2.</b> Next: your name and number. You pay nothing here.</p>
          </div>
        )}
        {step === 'who' && (
          <div className="bp-row who">
            <button type="button" className="bp-sum" onClick={() => goTo('pick')} aria-label="Change activity, date or people"><span><b>{chosen?.name ?? 'Group trip'}</b><small>{date && day(date, { weekday: 'short', day: 'numeric', month: 'short' })}, {count} {count === 1 ? 'person' : 'people'}</small></span><Pencil size={17} aria-hidden /></button>
            <TextField label="Full name" icon={<UserRound className="ic" strokeWidth={1.75} aria-hidden />} placeholder="Your name" autoComplete="name" maxLength={100} value={name} onChange={(e) => { setName(e.target.value); clear('name'); }} error={errors.name} />
            <TextField label="Mobile number" icon={<span className="ic cc" aria-hidden="true">+91</span>} placeholder="10 digits" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} value={tel} onChange={(e) => { setTel(e.target.value); clear('phone'); }} error={errors.phone} />
            <button type="submit" className="btn btn-primary bp-go" aria-disabled={busy}>{busy ? <><LoaderCircle size={19} className="animate-spin" aria-hidden /> Sending</> : <>Send Enquiry <ArrowRight size={19} className="arrow" aria-hidden /></>}</button>
            <p className="bp-note"><b>Step 2 of 2.</b> This is a request. We reply with availability and the price.</p>
            {failure && <p className="bp-err all" role="alert">{failure} You can also <a href={wa} target="_blank" rel="noopener">message us on WhatsApp</a>.</p>}
          </div>
        )}
        {(step === 'sent' || step === 'offline') && (
          <div className="bp-row done">
            <div tabIndex={-1} data-result role="status">
              {step === 'sent' ? <><h2>Request received. <span>Reference {reference}</span></h2><p>We will reply with availability and the price. Nothing is booked until you and our team agree on it.</p></>
                : <><h2>Send it on WhatsApp</h2><p>Your details are already in the message, so just press send. Or call us on <a href={`tel:${phone}`}>{phoneLabel}</a>.</p></>}
            </div>
            <a href={wa} target="_blank" rel="noopener" className="btn btn-primary bp-go"><Wa /> {step === 'sent' ? 'Continue on WhatsApp' : 'Open WhatsApp'}</a>
            <button type="button" className="bp-again" onClick={() => { setReference(''); goTo('pick'); }}>{step === 'sent' ? 'Plan another' : 'Change details'}</button>
          </div>
        )}
      </form></div>
    </div>
  );
}
