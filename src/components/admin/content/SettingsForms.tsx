/** Homepage, FAQs, SEO and business settings. Each is one document saved as a whole, guarded by its version. */
import { useState, type ReactNode } from 'react';
import { ExternalLink, Plus } from 'lucide-react';
import { Field, Panel, SubmitButton } from '../ui';
import { send } from '@/lib/admin-api';
import type { SettingsMap } from '@/lib/settings';
import { CLIP_MB, FaqEditor, NumberField, PhotoSrcField, Repeater, SaveBar, SearchPreview, SeoText, Toggle, VideoField, useDraft, type Errors } from './kit';

type Key = keyof SettingsMap;
type Loaded<K extends Key> = { value: SettingsMap[K]; version: string | null };
function useSetting<K extends Key>(key: K, initial: Loaded<K>) {
  const d = useDraft<{ value: SettingsMap[K]; version: string | null }>(initial);
  const save = () => d.submit('save', (now, base) => send(`/api/admin/settings/${key}`, 'PUT', { value: now.value, version: base.version }), 'Saved. The site is updated.');
  return { ...d, v: d.value.value, put: (patch: Partial<SettingsMap[K]>) => d.setValue((x) => ({ ...x, value: { ...x.value, ...patch } })), putAll: (value: SettingsMap[K]) => d.setValue((x) => ({ ...x, value })), save };
}
function Shell({ d, children, view }: { d: { dirty: boolean; busy: string; problem: { message: string; code: string } | null; save: () => unknown }; children: ReactNode; view: string }) {
  return <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); void d.save(); }}>{children}<SaveBar dirty={d.dirty} busy={d.busy} problem={d.problem}><a className="abtn" href={view} target="_blank" rel="noopener"><ExternalLink size={16} aria-hidden />View page</a><SubmitButton busy={Boolean(d.busy)} disabled={!d.dirty}>Save</SubmitButton></SaveBar></form>;
}

type Home = SettingsMap['home'];
const SECTION_LABEL: [keyof Home['sections'], string, string?][] = [
  ['categories', 'Categories'], ['activities', 'Activities'], ['campaign', 'Campaign banner'], ['packages', 'Packages'], ['rishikesh', 'Rishikesh story'], ['why', 'Why us'], ['gallery', 'Gallery'],
  ['reviews', 'Reviews', 'Also hidden while no review is published'], ['how', 'How it works'], ['faqs', 'Questions'],
];
export function HomeForm({ initial }: { initial: Loaded<'home'> }) {
  const d = useSetting('home', initial);
  const { v, put, errors } = d;
  type Block = 'hero' | 'campaign' | 'rishikesh' | 'cta';
  /** One text field of one block. */
  const line = <B extends Block>(block: B, key: keyof Home[B] & string, label: string, max: number, o: { hint?: string; rows?: number } = {}) => {
    const props = { label, maxLength: max, hint: o.hint, value: v[block][key] as string, error: errors[`${block}.${key}`] };
    const change = (value: string) => put({ [block]: { ...v[block], [key]: value } });
    return o.rows ? <Field {...props} as="textarea" rows={o.rows} onChange={(e) => change(e.target.value)} /> : <Field {...props} onChange={(e) => change(e.target.value)} />;
  };
  const photo = <B extends Block>(block: B, key: keyof Home[B] & string, label: string) => <PhotoSrcField label={label} value={v[block][key] as string} error={errors[`${block}.${key}`]} onChange={(src) => put({ [block]: { ...v[block], [key]: src } })} />;
  const two = 'grid grid-cols-1 gap-4 md:grid-cols-2';
  return (
    <Shell d={d} view="/">
      <Panel title="Top of the page"><div className="space-y-5">
        <div className={two}>{line('hero', 'eyebrow', 'Small line above the title', 80)}{line('hero', 'line1', 'Title, first line', 40)}{line('hero', 'line2', 'Title, second line', 40)}{line('hero', 'script', 'Orange brush word', 40, { hint: 'One word. It follows the second line.' })}</div>
        {line('hero', 'text', 'Introduction', 400, { rows: 3 })}
        <div className={two}>{photo('hero', 'image', 'Background photo, wide screens')}{photo('hero', 'imageMobile', 'Background photo, phones')}</div>
        <VideoField label="Story video" value={v.hero.storyVideoUrl} error={errors['hero.storyVideoUrl']} hint={`Opens from the watch button. Leave it empty and the button is hidden. MP4 or WebM, up to ${CLIP_MB} MB, or a link.`} onChange={(storyVideoUrl) => d.setValue((x) => ({ ...x, value: { ...x.value, hero: { ...x.value.hero, storyVideoUrl } } }))} />
      </div></Panel>
      <Panel title="Sections on the homepage"><div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">{SECTION_LABEL.map(([key, label, hint]) => <Toggle key={key} label={label} hint={hint} checked={v.sections[key]} onChange={(on) => put({ sections: { ...v.sections, [key]: on } })} />)}</div></Panel>
      <Panel title="Campaign banner"><div className="space-y-4"><div className={two}>{line('campaign', 'line1', 'First line', 60)}{line('campaign', 'line2', 'Second line', 60)}</div>{line('campaign', 'text', 'Text', 300, { rows: 2 })}{photo('campaign', 'image', 'Photo')}</div></Panel>
      <Panel title="Rishikesh story"><div className="space-y-4"><div className={two}>{line('rishikesh', 'line1', 'First line', 80)}{line('rishikesh', 'line2', 'Second line', 80)}</div>{line('rishikesh', 'text', 'Text', 600, { rows: 3 })}{photo('rishikesh', 'image', 'Photo')}</div></Panel>
      <Panel title="Why us"><p className="mb-4 text-sm text-slate">Write only what is true today. Avoid numbers, awards and guarantees you cannot prove.</p>
        <Repeater items={v.why} onChange={(why) => put({ why })} make={() => ({ title: '', text: '' })} addLabel="Add point" noun="Point" name="why" errors={errors} collapsible max={8} titleOf={(w, i) => w.title || `Point ${i + 1}`} empty="No points. The section stays hidden.">
          {(w, set, i) => <><Field label="Point title" maxLength={60} value={w.title} error={errors[`why.${i}.title`]} onChange={(e) => set({ title: e.target.value })} /><Field as="textarea" rows={2} label="Point text" maxLength={240} value={w.text} error={errors[`why.${i}.text`]} onChange={(e) => set({ text: e.target.value })} /></>}
        </Repeater></Panel>
      <Panel title="Closing banner"><div className="space-y-4"><div className={two}>{line('cta', 'line1', 'First line', 60)}{line('cta', 'line2', 'Second line', 60)}{line('cta', 'script', 'Orange brush word', 40)}</div>{line('cta', 'text', 'Text', 300, { rows: 2 })}{photo('cta', 'image', 'Photo')}</div></Panel>
    </Shell>
  );
}
export function FaqsForm({ initial }: { initial: Loaded<'faqs'> }) {
  const d = useSetting('faqs', initial);
  // The value is a list, so problems arrive as "0.q"; the shared editor expects a name in front.
  const errors: Errors = Object.fromEntries(Object.entries(d.errors).map(([k, m]) => [`faqs.${k}`, m]));
  return <Shell d={d} view="/faqs"><Panel title="General questions"><p className="mb-4 text-sm text-slate">Shown on the FAQs page and the homepage. Questions about one activity belong in that activity.</p><FaqEditor value={d.v} onChange={d.putAll} errors={errors} /></Panel></Shell>;
}
const PAGES: [string, string][] = [['/', 'Homepage'], ['/activities', 'Activities'], ['/packages', 'Packages'], ['/experiences', 'Experiences'], ['/gallery', 'Gallery'], ['/about', 'About'], ['/contact', 'Contact'], ['/book', 'Book'], ['/faqs', 'FAQs'], ['/privacy', 'Privacy'], ['/terms', 'Terms']];
export function SeoForm({ initial }: { initial: Loaded<'seo'> }) {
  const d = useSetting('seo', initial);
  const { v, put, errors } = d;
  const [path, setPath] = useState('/');
  const [custom, setCustom] = useState('');
  const paths = [...new Set([...PAGES.map(([p]) => p), ...Object.keys(v.pages)])];
  const now = v.pages[path] ?? { title: '', description: '' };
  const edit = (p: { title?: string; description?: string }) => {
    const next = { ...now, ...p };
    const pages = { ...v.pages };
    if (next.title || next.description) pages[path] = next; else delete pages[path];
    put({ pages });
  };
  const add = () => { const p = `/${custom.trim().replace(/^https?:\/\/[^/]+/, '').replace(/^\/+|\/+$/g, '').toLowerCase()}`; if (/^\/[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(p)) { setPath(p); setCustom(''); } };
  const name = (p: string) => PAGES.find(([x]) => x === p)?.[1] ?? p;
  const bad = Object.keys(errors).find((k) => k.startsWith('pages'));
  return (
    <Shell d={d} view={path}>
      <Panel title="Default description"><Field as="textarea" label="Used by any page without its own description" rows={3} maxLength={320} hint={`${v.defaultDescription.length} characters. Aim for 90 to 160.`} value={v.defaultDescription} error={errors.defaultDescription} onChange={(e) => put({ defaultDescription: e.target.value })} /></Panel>
      <Panel title="Text for one page"><div className="space-y-5">
        <p className="text-sm text-slate">What you write here replaces the title and description of that page in search results. Activities and packages also have their own search section in their editor; an entry here wins over it.</p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field as="select" label="Page" value={path} onChange={(e) => setPath(e.target.value)}>{[...new Set([...paths, path])].map((p) => <option key={p} value={p}>{name(p)}{v.pages[p] ? ' (customised)' : ''}</option>)}</Field>
          <div className="flex items-end gap-2"><Field wrapClass="flex-1 min-w-0" label="Another page address" placeholder="/activities/river-rafting" value={custom} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} /><button type="button" className="abtn" onClick={add} disabled={!custom.trim()}><Plus size={16} aria-hidden />Open</button></div>
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2"><div className="space-y-4"><SeoText title={now.title} description={now.description} onChange={edit} errors={errors} prefix={`pages.${path}.`} /></div><div><SearchPreview title={now.title || `${name(path)} (the page title)`} description={now.description || v.defaultDescription} path={path} /></div></div>
        {bad && <p role="alert" className="error">{bad.replace(/^pages\./, '')}: {errors[bad]}</p>}
      </div></Panel>
    </Shell>
  );
}
export function BusinessForm({ initial }: { initial: Loaded<'business'> }) {
  const d = useSetting('business', initial);
  const { v, put, errors } = d;
  type TextKey = 'name' | 'tagline' | 'phone' | 'phoneLabel' | 'whatsapp' | 'email' | 'locality' | 'region' | 'postalCode' | 'hours' | 'plusCode' | 'mapsUrl';
  const text = (label: string, key: TextKey, max: number, hint?: string) => <Field label={label} maxLength={max} hint={hint} value={v[key]} error={errors[key]} onChange={(e) => put({ [key]: e.target.value })} />;
  const social = (label: string, key: 'instagram' | 'facebook' | 'youtube') => <Field label={label} type="url" maxLength={500} value={v.social[key]} error={errors[`social.${key}`]} onChange={(e) => put({ social: { ...v.social, [key]: e.target.value } })} />;
  const rating = v.googleRating, two = 'grid grid-cols-1 gap-4 md:grid-cols-2', three = 'grid grid-cols-1 gap-4 md:grid-cols-3';
  return (
    <Shell d={d} view="/contact">
      <Panel title="Business"><div className="space-y-4"><div className={two}>{text('Business name', 'name', 80)}{text('Tagline', 'tagline', 160)}</div>
        <Field as="textarea" label="Short introduction" rows={3} maxLength={600} value={v.intro} error={errors.intro} onChange={(e) => put({ intro: e.target.value })} /></div></Panel>
      <Panel title="Contact"><div className={two}>
        {text('Phone number for calls', 'phone', 16, 'With + and the country code, no spaces.')}{text('Phone number as shown', 'phoneLabel', 30)}
        {text('WhatsApp number', 'whatsapp', 15, 'Digits only, with 91 in front. Test it after saving.')}{text('Email', 'email', 120, 'Shown on the site. New enquiries are also sent here unless NOTIFY_EMAIL is set on the server.')}
      </div></Panel>
      <Panel title="Address and hours"><div className="space-y-4">
        <Field as="textarea" label="Address" rows={2} maxLength={300} value={v.address} error={errors.address} onChange={(e) => put({ address: e.target.value })} />
        <div className={three}>{text('Town', 'locality', 80)}{text('State', 'region', 80)}{text('PIN code', 'postalCode', 12)}</div>
        {text('Opening hours', 'hours', 80)}
      </div></Panel>
      <Panel title="Map"><div className="space-y-4">
        <div className={three}>
          <NumberField label="Latitude" value={v.lat} error={errors.lat} onChange={(x) => put({ lat: x as number })} /><NumberField label="Longitude" value={v.lng} error={errors.lng} onChange={(x) => put({ lng: x as number })} />{text('Plus code', 'plusCode', 60)}
        </div>
        {text('Google Maps link', 'mapsUrl', 500, 'The share link of your Google listing.')}
        <a className="alink inline-flex min-h-11 items-center text-sm" href={`https://www.google.com/maps?q=${v.lat},${v.lng}`} target="_blank" rel="noopener noreferrer">Check these coordinates on Google Maps</a>
      </div></Panel>
      <Panel title="Google rating"><p className="mb-4 text-sm text-slate">Copy it from your Google listing and update it when it changes. 0 hides it.</p><div className={two}>
        <NumberField label="Rating out of 5" min={0} max={5} value={rating.value} error={errors['googleRating.value']} onChange={(x) => put({ googleRating: { ...rating, value: x as number } })} />
        <Field label="Checked in" maxLength={40} hint="Printed beside the rating." value={rating.asOf} error={errors['googleRating.asOf']} onChange={(e) => put({ googleRating: { ...rating, asOf: e.target.value } })} />
      </div></Panel>
      <Panel title="Social profiles"><p className="mb-4 text-sm text-slate">An empty field hides that icon.</p><div className={three}>{social('Instagram', 'instagram')}{social('Facebook', 'facebook')}{social('YouTube', 'youtube')}</div></Panel>
    </Shell>
  );
}
