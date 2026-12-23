/** Editor for activities and packages. Only changed fields are sent, together with the version that was loaded. */
import { useState, type ReactNode } from 'react';
import { Archive, Copy, ExternalLink } from 'lucide-react';
import { navigate } from 'astro:transitions/client';
import { Field, Modal, Panel, StatusPill, SubmitButton, attempt } from '../ui';
import { send } from '@/lib/admin-api';
import { LAYOUT_LABEL } from '@/lib/admin-schemas';
import { inr } from '@/lib/format';
import { CATEGORIES, CATEGORY_LABEL, LAYOUTS, type Category, type Layout } from '@/lib/constants';
import { FaqEditor, LinesField, NumberField, PhotoField, PhotoList, Repeater, SaveBar, SeoFields, Toggle, VideoField, sameJson, useDraft } from './kit';
import { DeleteButton } from './EntityList';
import { slugify, toActivity, toPackage, type ActivityForm, type Fact, type Kind, type Option, type PackageForm, type Status } from './entity';

type AnyForm = ActivityForm | PackageForm;
type Props = { kind: Kind; row: Record<string, unknown>; /** For packages. */ activities?: { slug: string; name: string; status: string }[] };
const NORMAL = { activities: toActivity, packages: toPackage };
type TextKey = 'tagline' | 'summary' | 'description' | 'duration' | 'priceNote' | 'location' | 'season' | 'groupSize' | 'badge';

export default function EntityEditor({ kind, row, activities = [] }: Props) {
  const d = useDraft<AnyForm>(NORMAL[kind](row));
  const { value: v, saved, errors, busy, dirty } = d;
  const [slugAsk, setSlugAsk] = useState<Status | null>(null);
  const set = d.set as (p: Partial<ActivityForm & PackageForm>) => void;

  const save = (status: Status, confirmSlugChange = false) => d.submit(status === saved.status ? 'save' : status, async (now, base) => {
    const next: AnyForm = { ...now, status };
    const changed = Object.fromEntries(Object.entries(next).filter(([key, x]) => key !== 'id' && key !== 'updatedAt' && !sameJson(x, base[key as keyof AnyForm])));
    return NORMAL[kind](await send<Record<string, unknown>>(`/api/admin/${kind}/${base.id}`, 'PATCH', { ...changed, version: base.updatedAt, ...(confirmSlugChange ? { confirmSlugChange } : {}) }));
  }, status === saved.status ? 'Saved' : { published: 'Published', draft: 'Moved back to draft', archived: 'Archived' }[status]);
  const start = (status: Status) => { if (saved.status === 'published' && v.slug !== saved.slug) setSlugAsk(status); else void save(status); };

  const activity = kind === 'activities' ? (v as ActivityForm) : null;
  const pack = kind === 'packages' ? (v as PackageForm) : null;
  const text = (key: TextKey, label: string, max: number, hint?: ReactNode, rows?: number) => {
    const common = { label, maxLength: max, hint, value: (v as unknown as Record<string, string>)[key], error: errors[key] };
    return rows ? <Field {...common} as="textarea" rows={rows} onChange={(e) => set({ [key]: e.target.value })} /> : <Field {...common} onChange={(e) => set({ [key]: e.target.value })} />;
  };
  const price = (value: number | null, onChange: (v: number | null) => void, error?: string, label = 'Price per person in rupees') => <NumberField label={label} value={value} scale={100} error={error} hint={value ? `Shown as ${inr(value)}.` : 'Empty shows "Price on request". Enter only a confirmed price.'} onChange={onChange} />;

  const sections: { id: string; title: string; body: ReactNode }[] = [
    { id: 'basics', title: 'Basics', body: <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="Name" required maxLength={120} value={v.name} error={errors.name} onChange={(e) => set({ name: e.target.value })} />
        <Field label="Web address" required maxLength={80} value={v.slug} error={errors.slug} hint={<>/{kind}/{v.slug}{saved.status === 'published' && v.slug !== saved.slug ? '. This page is live: the old address will forward to the new one.' : ''}</>} onChange={(e) => set({ slug: e.target.value })} onBlur={() => set({ slug: slugify(v.slug) })} />
      </div>
      {activity && <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field as="select" label="Category" value={activity.category} error={errors.category} onChange={(e) => set({ category: e.target.value as Category })}>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}</Field>
        <Field as="select" label="Page design" value={activity.layout} error={errors.layout} hint="How the activity's own page is composed." onChange={(e) => set({ layout: e.target.value as Layout })}>{LAYOUTS.map((l) => <option key={l} value={l}>{LAYOUT_LABEL[l]}</option>)}</Field>
      </div>}
      <div className="grid grid-cols-1 gap-x-4 gap-y-2 md:grid-cols-2">
        <NumberField label="Position in lists" value={v.order} error={errors.order} hint="Lower numbers come first." onChange={(x) => set({ order: x as number })} />
        <div className="md:pt-6"><Toggle label="Featured" checked={v.featured} onChange={(featured) => set({ featured })} hint="Gives it a place in the highlighted lists on the site." /></div>
      </div>
    </div> },
    { id: 'text', title: 'Text', body: <div className="space-y-4">
      {text('tagline', 'Tagline', 160, 'One line under the name.')}
      {text('summary', 'Short summary', 320, `Shown on cards and in lists. ${v.summary.length} of 320 characters.`, 2)}
      {text('description', 'Description', 8000, 'Plain text. Leave an empty line between paragraphs.', 8)}
      {activity && <LinesField label="Highlights" name="highlights" rows={5} value={activity.highlights} errors={errors} onChange={(highlights) => set({ highlights })} />}
    </div> },
    ...(pack ? [
      { id: 'activities', title: 'Activities in this package', body: <PickActivities value={pack.activities} options={activities} error={errors.activities} onChange={(x) => set({ activities: x })} /> },
      { id: 'plan', title: 'Plan', body: <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">{text('duration', 'Duration', 80)}{text('groupSize', 'Group size', 80, 'Leave empty until the minimum is agreed.')}{text('badge', 'Badge', 24, 'A short label on the photo. Use only what you can prove.')}</div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <LinesField label="Included" name="inclusions" value={pack.inclusions} errors={errors} onChange={(inclusions) => set({ inclusions })} />
          <LinesField label="Not included" name="exclusions" value={pack.exclusions} errors={errors} onChange={(exclusions) => set({ exclusions })} />
        </div>
      </div> },
    ] : []),
    ...(activity ? [
      { id: 'facts', title: 'Facts', body: <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">{text('location', 'Location', 160)}{text('duration', 'Duration', 80)}{text('season', 'Season', 160)}</div>
        <Repeater<Fact> items={activity.facts} onChange={(facts) => set({ facts })} make={() => ({ label: '', value: '' })} addLabel="Add fact" noun="Fact" name="facts" errors={errors} max={16} titleOf={(x, i) => x.label || `Fact ${i + 1}`} empty="No facts yet. Add short ones, such as River: Ganga.">
          {(x, edit, i) => <div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><Field label="Fact name" maxLength={60} value={x.label} error={errors[`facts.${i}.label`]} onChange={(e) => edit({ label: e.target.value })} /><Field label="Fact" maxLength={160} value={x.value} error={errors[`facts.${i}.value`]} onChange={(e) => edit({ value: e.target.value })} /></div>}
        </Repeater>
      </div> },
      { id: 'options', title: 'Options', body: <><p className="mb-4 text-sm text-slate">Choices inside this activity, for example the river stretches of rafting.</p>
        <Repeater<Option> items={activity.options} onChange={(options) => set({ options })} make={() => ({ name: '', detail: '', meta: '', pricePaise: null })} addLabel="Add option" noun="Option" name="options" errors={errors} collapsible max={20} titleOf={(x, i) => x.name || `Option ${i + 1}`} empty="No options. The page shows the activity as one thing.">
          {(x, edit, i) => <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><Field label="Option name" required maxLength={120} value={x.name} error={errors[`options.${i}.name`]} onChange={(e) => edit({ name: e.target.value })} /><Field label="Short fact" maxLength={80} value={x.meta} error={errors[`options.${i}.meta`]} onChange={(e) => edit({ meta: e.target.value })} /></div>
            <Field as="textarea" rows={2} label="Option description" maxLength={400} value={x.detail} error={errors[`options.${i}.detail`]} onChange={(e) => edit({ detail: e.target.value })} />
            {price(x.pricePaise, (pricePaise) => edit({ pricePaise }), errors[`options.${i}.pricePaise`])}
          </>}
        </Repeater></> },
      { id: 'requirements', title: 'Requirements and safety', body: <LinesField label="Who can join and what to know" name="requirements" value={activity.requirements} errors={errors} hint="One per line. Write age or weight limits only after the operator confirms them." onChange={(requirements) => set({ requirements })} /> },
    ] : []),
    { id: 'price', title: 'Price', body: <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{price(v.pricePaise, (pricePaise) => set({ pricePaise }), errors.pricePaise)}{text('priceNote', 'Price note', 200, 'Shown beside the price, for example what it covers.')}</div> },
    { id: 'photos', title: activity ? 'Photos and video' : 'Photos', body: <div className="space-y-7">
      <PhotoField name="hero" value={v.hero} errors={errors} onChange={(hero) => set({ hero })} />
      <PhotoList value={v.images} errors={errors} onChange={(up) => d.setValue((now) => ({ ...now, images: up(now.images) }))} />
      {activity && <VideoField label="Video" value={activity.videoUrl} error={errors.videoUrl} onChange={(videoUrl) => set({ videoUrl })} />}
    </div> },
    ...(activity ? [{ id: 'faqs', title: 'Questions and answers', body: <FaqEditor value={activity.faqs} errors={errors} onChange={(faqs) => set({ faqs })} /> }] : []),
    { id: 'seo', title: 'Search engines', body: <SeoFields value={v.seo} errors={errors} path={`/${kind}/${v.slug}`} fallback={{ title: v.name, description: v.summary }} onChange={(seo) => set({ seo })} /> },
  ];

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StatusPill status={saved.status} />
        <span className="flex-1" />
        {saved.status === 'published' && <a className="abtn" href={`/${kind}/${saved.slug}`} target="_blank" rel="noopener"><ExternalLink size={16} aria-hidden />View page</a>}
        <button type="button" className="abtn" disabled={dirty || Boolean(busy)} title={dirty ? 'Save first' : undefined} onClick={() => attempt(async () => { const c = await send<{ id: string }>(`/api/admin/${kind}/${saved.id}/duplicate`, 'POST'); await navigate(`/admin/${kind}/${c.id}`); }, 'Copied as a draft')}><Copy size={16} aria-hidden />Duplicate</button>
        {saved.status !== 'archived' && <button type="button" className="abtn" disabled={dirty || Boolean(busy)} title={dirty ? 'Save first' : 'Takes it off the site and keeps it here'} onClick={() => start('archived')}><Archive size={16} aria-hidden />Archive</button>}
        <DeleteButton kind={kind} id={saved.id} name={saved.name} onDone={() => { d.setValue(saved); setTimeout(() => void navigate(`/admin/${kind}`), 0); }} />
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[180px_minmax(0,1fr)]">
        <nav aria-label="Sections" className="hidden xl:block"><ul className="sticky top-24 space-y-0.5 text-sm">{sections.map((s) => <li key={s.id}><a href={`#${s.id}`} className="block rounded-lg px-3 py-2 font-medium text-slate hover:bg-white hover:text-ink">{s.title}</a></li>)}</ul></nav>
        <form className="min-w-0 space-y-5" noValidate onSubmit={(e) => { e.preventDefault(); start(saved.status); }}>
          {sections.map((s) => <div key={s.id} id={s.id} className="scroll-mt-20"><Panel title={s.title}>{s.body}</Panel></div>)}
          <SaveBar dirty={dirty} busy={busy} problem={d.problem}>
            {saved.status !== 'draft' && <button type="button" className="abtn" disabled={Boolean(busy)} onClick={() => start('draft')}>{saved.status === 'archived' ? 'Restore as draft' : 'Unpublish'}</button>}
            <SubmitButton className={saved.status === 'published' ? 'abtn abtn-primary' : 'abtn'} busy={busy === 'save'} disabled={!dirty || Boolean(busy)}>{saved.status === 'published' ? 'Save changes' : 'Save'}</SubmitButton>
            {saved.status !== 'published' && <SubmitButton type="button" busy={busy === 'published'} disabled={Boolean(busy)} onClick={() => start('published')}>Publish</SubmitButton>}
          </SaveBar>
        </form>
      </div>
      <Modal open={slugAsk !== null} onClose={() => setSlugAsk(null)} size="sm" title="Change the live web address?" footer={<><button type="button" className="abtn" onClick={() => setSlugAsk(null)}>Go back</button><button type="button" className="abtn abtn-dark" onClick={() => { const s = slugAsk as Status; setSlugAsk(null); void save(s, true); }}>Change address and save</button></>}>
        <p className="text-sm leading-relaxed">/{kind}/{saved.slug} becomes /{kind}/{v.slug}. Old links will forward to the new address. Search engines may need a few weeks to catch up.</p>
      </Modal>
    </>
  );
}

function PickActivities({ value, options, error, onChange }: { value: string[]; options: { slug: string; name: string; status: string }[]; error?: string; onChange: (v: string[]) => void }) {
  if (!options.length) return <p className="text-sm text-slate">There are no activities yet. Create one first.</p>;
  return (
    <fieldset>
      <legend className="mb-2 text-sm text-slate">Shown on the site in the order you tick them. An activity that is not published is left out until it is.</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {options.map((o) => { const at = value.indexOf(o.slug); return (
          <label key={o.slug} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm font-semibold ${at >= 0 ? 'border-teal bg-[#edf5f4]' : 'border-line bg-white hover:border-[#82969a]'}`}>
            <input type="checkbox" className="size-5 shrink-0 accent-teal-mid" checked={at >= 0} onChange={(e) => onChange(e.target.checked ? [...value, o.slug] : value.filter((s) => s !== o.slug))} />
            <span className="min-w-0 flex-1">{o.name}{o.status !== 'published' && <span className="block text-xs font-normal text-[#7a4300]">Not published</span>}</span>
            {at >= 0 && <span className="text-xs font-semibold text-slate tabular-nums"><span className="sr-only">Position </span>{at + 1}</span>}
          </label>
        ); })}
      </div>
      {error && <p className="error">{error}</p>}
    </fieldset>
  );
}
