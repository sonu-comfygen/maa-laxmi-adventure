import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useForm, useWatch, type FieldPath } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { ArrowRight, CalendarDays, Check, LoaderCircle, MessageCircle, Minus, MountainSnow, Phone, Plus } from 'lucide-react';
import { enquirySchema, type EnquiryInput, type EnquiryResponse } from '@/lib/api-types';
import { ApiFailure, call } from '@/lib/api-client';
import { MAX_PARTICIPANTS, TIME_LABEL, TIME_SLOTS, type EnquiryKind, type TimeSlot } from '@/lib/constants';
import { day } from '@/lib/format';
import { waLink } from '@/lib/whatsapp';
import { Calendar, shift } from './Calendar';
import { SeasonNote } from './SeasonNote';
import './enquiry-form.css';

type Choice = { slug: string; name: string; note?: string; photo?: string; position?: string; /** Ready-made texts, such as the rafting stretches. */ options?: string[]; /** Activities inside a package. */ parts?: string[] };
export interface EnquiryFormProps {
  activities: Choice[]; packages: Choice[]; whatsapp: string; phone: string; phoneLabel: string;
  /** Today in India, from the server. */
  today: string;
  initial?: { kind?: EnquiryKind; activity?: string; package?: string; date?: string; participants?: number; time?: TimeSlot; name?: string; phone?: string };
  /** The page is about one activity (initial.activity), so the form never asks which one. */
  fixed?: boolean;
}
type Values = z.output<typeof enquirySchema>;
type Name = FieldPath<EnquiryInput>;
const KINDS: { kind: EnquiryKind; label: string }[] = [{ kind: 'activity', label: 'Activity' }, { kind: 'package', label: 'Package' }, { kind: 'group', label: 'Group or company' }, { kind: 'general', label: 'Question' }];
/** Screen order. Used to move focus to the first problem. */
const ORDER: Name[] = ['activity', 'package', 'preferredDate', 'preferredTime', 'participants', 'name', 'phone', 'email', 'company', 'message'];

/** Keeps '25 km' on one line. */
const keep = (t: string) => t.replace(/(\d) km\b/g, '$1\u00a0km');

export default function EnquiryForm({ activities, packages, whatsapp, phone, phoneLabel, today, initial = {}, fixed = false }: EnquiryFormProps) {
  const id = useId();
  const [ready, setReady] = useState(false);
  const [result, setResult] = useState<{ values: Values; option: string; note?: string; reference?: string } | null>(null);
  const [failure, setFailure] = useState('');
  const panel = useRef<HTMLDivElement>(null);
  const kinds = KINDS.filter((k) => (k.kind !== 'package' || packages.length > 0) && (k.kind !== 'activity' || activities.length > 0));
  const startKind = initial.kind ?? (initial.package ? 'package' : activities.length ? 'activity' : 'general');
  const { register, handleSubmit, setError, setValue, getValues, setFocus, clearErrors, reset, control, formState: { errors, isSubmitting } } = useForm<EnquiryInput, unknown, Values>({
    resolver: zodResolver(enquirySchema), shouldFocusError: false,
    defaultValues: {
      kind: startKind, activity: initial.activity ?? '', package: initial.package ?? '', preferredDate: initial.date ?? '', preferredTime: initial.time ?? 'any',
      participants: initial.participants ?? 2, name: initial.name ?? '', phone: initial.phone ?? '', email: '', company: '', message: '', website: '',
    },
  });
  const kind = useWatch({ control, name: 'kind' });
  const people = useWatch({ control, name: 'participants' });
  const [slug, packSlug, date, time] = useWatch({ control, name: ['activity', 'package', 'preferredDate', 'preferredTime'] });
  const [month, setMonth] = useState(false), [more, setMore] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  const options = fixed ? (activities.find((a) => a.slug === initial.activity)?.options ?? []) : [];
  const [option, setOption] = useState('');
  /** Room left for the note once the option is written in front of it. */
  const room = 2000 - (options.length ? Math.max(...options.map((o) => o.length)) + 10 : 0);

  useEffect(() => setReady(true), []);
  // The page can hand over a choice (the river on the rafting page), before or after this form has loaded.
  useEffect(() => {
    if (!fixed) return;
    const take = () => { const v = document.getElementById('book')?.dataset.option; if (v && options.includes(v)) { setOption(v); setResult(null); if (!['activity', 'group'].includes(getValues('kind'))) setValue('kind', 'activity'); } };
    take();
    document.addEventListener('ml:option', take);
    return () => document.removeEventListener('ml:option', take);
  }, []);
  useEffect(() => { if (result) { panel.current?.focus({ preventScroll: true }); panel.current?.scrollIntoView({ block: 'center' }); } }, [result]);

  const subjectOf = (v: Partial<Values>, opt = '') => {
    const plain = activities.find((a) => a.slug === v.activity)?.name, activity = plain && opt ? `${plain} (${opt})` : plain, pack = packages.find((p) => p.slug === v.package)?.name;
    if (v.kind === 'package') return pack && `the ${pack} package`;
    if (v.kind === 'group') return activity ? `${activity} for a group` : 'a group booking';
    return v.kind === 'activity' ? activity : undefined;
  };
  const chat = ({ values: v, option: opt, note, reference }: NonNullable<typeof result>) => waLink(whatsapp, { subject: subjectOf(v, opt), date: v.preferredDate, participants: v.kind === 'general' ? undefined : v.participants, time: v.preferredTime, name: v.name, company: v.kind === 'group' ? v.company : undefined, message: note, reference });
  const focusFirst = (names: string[]) => {
    const first = ORDER.find((n) => names.includes(n));
    if (first === 'email' || first === 'message') setMore(true);
    // After the paint, so a field inside the folded part is there to take focus.
    requestAnimationFrame(() => { if (first === 'preferredDate') form.current?.querySelector<HTMLElement>('.ef-days button')?.focus(); else if (first) setFocus(first); });
  };

  const submit = handleSubmit(async (v) => {
    setFailure('');
    const opt = v.kind === 'activity' || v.kind === 'group' ? option : '';
    const body: Values = { ...v, message: [opt && `Option: ${opt}`, v.message].filter(Boolean).join('\n') || undefined, activity: v.kind === 'activity' || v.kind === 'group' ? v.activity : undefined, package: v.kind === 'package' ? v.package : undefined, company: v.kind === 'group' ? v.company : undefined, page: location.pathname };
    try {
      const { reference } = await call<EnquiryResponse>('/api/enquiries', { body });
      setResult({ values: body, option: opt, note: v.message, reference });
    } catch (e) {
      if (!(e instanceof ApiFailure)) throw e;
      if (e.code === 'offline') { setResult({ values: body, option: opt, note: v.message }); return; }
      const known = Object.keys(e.fields).filter((k) => k in enquirySchema.shape);
      for (const k of known) setError(k as Name, { message: e.fields[k] });
      setFailure(e.message);
      focusFirst(known);
    }
  }, (errs) => { setFailure('Please check the highlighted fields.'); focusFirst(Object.keys(errs)); });

  if (result) {
    const { values: v, reference } = result;
    const lines: [string, string | undefined][] = [['For', subjectOf(v)?.replace(/^(the|a) /, '')], ['Option', keep(result.option) || undefined], ['Date', v.preferredDate && `${day(v.preferredDate)}${v.preferredTime !== 'any' ? `, ${TIME_LABEL[v.preferredTime].toLowerCase()}` : ''}`], ['People', v.kind === 'general' ? undefined : String(v.participants)]];
    return (
      <div ref={panel} tabIndex={-1} role="status" className="on-dark rounded-[var(--radius-card)] bg-teal p-6 text-white outline-none sm:p-9">
        <p className="font-head text-2xl leading-tight font-bold sm:text-3xl">{reference ? 'We have your request.' : 'One step left: send it on WhatsApp.'}</p>
        <p className="mt-3 max-w-[52ch] leading-relaxed text-white/85">{reference
          ? 'This is a request, not a confirmed booking. We will contact you on the number you gave with availability and the price. Your place is booked only after we confirm it with you.'
          : 'We could not save your request on the website just now, so it has not reached us yet. Your details are ready in a WhatsApp message. Press send there, or call us.'}</p>
        <dl className="mt-6 grid gap-x-8 border-t border-white/20 sm:grid-cols-2">
          {reference && <div className="flex justify-between gap-4 border-b border-white/20 py-3 sm:col-span-2"><dt className="text-white/75">Your reference</dt><dd className="text-lg font-extrabold tracking-wide text-lime">{reference}</dd></div>}
          {lines.filter(([, value]) => value).map(([k, value]) => <div key={k} className="flex justify-between gap-4 border-b border-white/20 py-3"><dt className="text-white/75">{k}</dt><dd className="text-right font-bold">{value}</dd></div>)}
        </dl>
        <div className="mt-7 flex flex-wrap gap-3">
          <a className="btn btn-primary" href={chat(result)} target="_blank" rel="noopener"><MessageCircle aria-hidden className="size-5" />{reference ? 'Continue on WhatsApp' : 'Open WhatsApp'}</a>
          <a className="btn btn-glass" href={`tel:${phone}`}><Phone aria-hidden className="size-5" />{phoneLabel}</a>
        </div>
        <button type="button" className="mt-4 min-h-11 font-bold underline underline-offset-4" onClick={() => { if (reference) { reset(); setOption(''); } setFailure(''); setResult(null); }}>{reference ? 'Send another request' : 'Change my details'}</button>
      </div>
    );
  }

  /** Values in the server HTML too, so the form is filled before hydration. */
  const start = control._defaultValues as Record<string, string | number | undefined>;
  /** Label, control and error wired together. */
  const field = (name: Name, label: string, render: (p: { id: string; className: string; 'aria-invalid': boolean; 'aria-describedby'?: string; defaultValue?: string | number }) => ReactNode) => {
    const error = errors[name]?.message;
    return (
      <div className="min-w-0">
        <label className="label" htmlFor={`${id}-${name}`}>{label}</label>
        {render({ id: `${id}-${name}`, className: 'field', 'aria-invalid': !!error, 'aria-describedby': error ? `${id}-${name}-error` : undefined, defaultValue: start[name] })}
        {error && <p id={`${id}-${name}-error`} className="error">{error}</p>}
      </div>
    );
  };
  const count = Number.isFinite(people) ? Number(people) : 0;
  const step = (by: number) => setValue('participants', Math.min(MAX_PARTICIPANTS, Math.max(1, count + by)), { shouldValidate: true, shouldDirty: true });
  const setDate = (v: string) => { setValue('preferredDate', v, { shouldValidate: true, shouldDirty: true }); };
  const problem = (name: Name) => errors[name]?.message && <p id={`${id}-${name}-error`} className="error">{errors[name].message}</p>;
  /** Picture tiles. Real radio buttons underneath, so arrow keys and screen readers work as usual. */
  const tiles = (name: 'activity' | 'package', legend: string, list: Choice[]) => (
    <fieldset className="ef-block" aria-describedby={errors[name] ? `${id}-${name}-error` : undefined}>
      <legend>{legend}</legend>
      <div className={`ef-tiles ${name}`}>
        {list.map((o) => (
          <label key={o.slug || 'any'} className="ef-tile">
            <input type="radio" value={o.slug} defaultChecked={start[name] === o.slug} aria-invalid={!!errors[name]} {...register(name)} />
            <span className="pic">{o.photo ? <img src={o.photo} alt="" loading="lazy" style={{ objectPosition: o.position }} /> : <MountainSnow aria-hidden />}</span>
            <span className="nm"><b>{o.name}</b>{o.note && <small>{o.note}</small>}</span>
            <i aria-hidden><Check /></i>
          </label>
        ))}
      </div>
      {problem(name)}
    </fieldset>
  );
  const what1 = activities.find((a) => a.slug === initial.activity)?.name ?? 'Activity';
  /** The put-in for rafting, or whatever choices the activity has. */
  const picks = (
    <fieldset className="ef-block">
      <legend>Which one would you like?</legend>
      <div className="ef-pills ef-options">{['', ...options].map((o) => <label key={o || 'any'}><input type="radio" name={`${id}-option`} value={o} checked={option === o} onChange={() => setOption(o)} />{o ? keep(o) : 'Not sure yet, help me choose'}</label>)}</div>
    </fieldset>
  );
  const days = Array.from({ length: 6 }, (_, i) => shift(today, i + 1));
  const other = !!date && !days.includes(date);
  const what = kind === 'package' ? packages.find((p) => p.slug === packSlug)?.name : kind === 'group' ? `${activities.find((a) => a.slug === slug)?.name ?? 'Group trip'}` : activities.find((a) => a.slug === slug)?.name;

  return (
    <div className="@container">
      <form ref={form} onSubmit={submit} noValidate method="post" className="ef">
        <fieldset className="ef-kind">
          <legend className="sr-only">What are you planning?</legend>
          {kinds.map((k) => (
            <label key={k.kind}>
              <input type="radio" value={k.kind} defaultChecked={k.kind === startKind} {...register('kind', { onChange: () => { clearErrors(); setFailure(''); } })} />{fixed && k.kind === 'activity' ? what1 : k.label}
            </label>
          ))}
        </fieldset>

        {(kind === 'activity' || kind === 'group') && options.length > 0 && picks}
        {kind === 'activity' && !fixed && tiles('activity', 'What would you like to do?', activities)}
        {kind === 'package' && tiles('package', 'Which package?', packages)}
        {kind === 'group' && <>{!fixed && tiles('activity', 'What would the group like to do?', [{ slug: '', name: 'Not sure yet', note: 'Help us choose' }, ...activities])}{field('company', 'Company or group (optional)', (p) => <input {...p} {...register('company')} autoComplete="organization" />)}</>}

        {kind !== 'general' && <>
          <fieldset className="ef-block" aria-describedby={errors.preferredDate ? `${id}-preferredDate-error` : undefined}>
            <legend>Which day?</legend>
            <div className="ef-days no-bar">
              {days.map((d, i) => <button key={d} type="button" aria-pressed={date === d} aria-label={day(d, { weekday: 'long', day: 'numeric', month: 'long' })} onClick={() => { setDate(d); setMonth(false); }}><small>{i ? day(d, { weekday: 'short' }) : 'Tomorrow'}</small><b>{Number(d.slice(8))}</b><small>{day(d, { month: 'short' })}</small></button>)}
              <button type="button" className="other" aria-expanded={month} aria-pressed={other} onClick={() => setMonth(!month)}><CalendarDays aria-hidden />{other ? <b className="set">{day(date, { day: 'numeric', month: 'short' })}</b> : <small>Other date</small>}</button>
            </div>
            {month && <div className="ef-month"><Calendar key={date} value={date ?? ''} today={today} onChange={(v) => { setDate(v); setMonth(false); }} /></div>}
            {problem('preferredDate')}
            <SeasonNote className="ef-season" date={date} camping={activities.some((a) => a.slug === 'camping')} slugs={kind === 'package' ? (packages.find((p) => p.slug === packSlug)?.parts ?? []) : slug ? [slug] : []} />
          </fieldset>
          <div className="ef-two">
            <fieldset className="ef-block">
              <legend>What time suits you?</legend>
              <div className="ef-pills">{TIME_SLOTS.map((t) => <label key={t}><input type="radio" value={t} defaultChecked={start.preferredTime === t} {...register('preferredTime')} />{TIME_LABEL[t]}</label>)}</div>
            </fieldset>
            <div className="ef-block">
              <label className="ef-legend" htmlFor={`${id}-participants`}>How many people?</label>
              <div className="ef-count">
                <button type="button" aria-label="One person fewer" disabled={count <= 1} onClick={() => step(-1)}><Minus aria-hidden /></button>
                <input id={`${id}-participants`} defaultValue={start.participants} aria-invalid={!!errors.participants} aria-describedby={errors.participants ? `${id}-participants-error` : undefined} {...register('participants', { valueAsNumber: true })} type="number" inputMode="numeric" min={1} max={MAX_PARTICIPANTS} required />
                <button type="button" aria-label="One person more" disabled={count >= MAX_PARTICIPANTS} onClick={() => step(1)}><Plus aria-hidden /></button>
              </div>
              {problem('participants')}
            </div>
          </div>
        </>}

        <fieldset className="ef-block">
          <legend>{kind === 'general' ? 'Your question' : 'Who should we reply to?'}</legend>
          <div className="ef-two">
            {field('name', 'Full name', (p) => <input {...p} {...register('name')} autoComplete="name" required />)}
            {field('phone', 'Mobile number', (p) => <input {...p} {...register('phone')} type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" required />)}
          </div>
          {kind === 'general' && <div className="mt-4">{field('message', 'What would you like to know?', (p) => <textarea {...p} {...register('message')} rows={4} />)}</div>}
          <details className="ef-more" open={more} onToggle={(e) => setMore(e.currentTarget.open)}>
            <summary><Plus aria-hidden />{kind === 'general' ? 'Add an email address' : 'Add an email or a note'}</summary>
            <div className="grid gap-4 pt-3">
              {field('email', 'Email (optional)', (p) => <input {...p} {...register('email')} type="email" autoComplete="email" />)}
              {kind !== 'general' && field('message', 'Special requirements (optional)', (p) => <textarea {...p} {...register('message')} maxLength={room} rows={3} placeholder="Ages, weights, health, pick-up" />)}
            </div>
          </details>
        </fieldset>

        <div className="absolute -left-[9999px]" aria-hidden="true"><label>Website<input {...register('website')} tabIndex={-1} autoComplete="off" /></label></div>
        <div className="ef-send on-dark">
          {kind !== 'general' && <dl>
            <div className="big"><dt>Your request</dt><dd className={what ? '' : 'empty'}>{what ?? 'Choose above'}{option && kind !== 'package' && <small>{keep(option)}</small>}</dd></div>
            <div><dt>Day</dt><dd className={date ? '' : 'empty'}>{date ? day(date, { weekday: 'short', day: 'numeric', month: 'short' }) : 'Not chosen'}{date && time && time !== 'any' ? `, ${TIME_LABEL[time].toLowerCase()}` : ''}</dd></div>
            <div><dt>People</dt><dd>{count || '-'}</dd></div>
          </dl>}
          <p role="alert" className={failure ? 'ef-fail' : 'sr-only'}>{failure}</p>
          <button type="submit" className="btn btn-primary w-full" disabled={!ready || isSubmitting}>
            {isSubmitting ? <><LoaderCircle aria-hidden className="size-5 animate-spin" />Sending your request</> : <>{kind === 'general' ? 'Send question' : 'Send request'}<ArrowRight aria-hidden className="arrow size-5" /></>}
          </button>
          <p className="ef-fine">{kind === 'general' ? 'We use these details only to answer you.' : 'This is a request, not a booking. We reply with availability and the price first.'} <a href="/privacy">Privacy</a></p>
        </div>
      </form>
    </div>
  );
}
