import { useState } from 'react';
import { Check, Copy, Plus } from 'lucide-react';
import { ConfirmButton, DataTable, Field, Modal, SearchInput, StatusPill, SubmitButton, fieldErrors, toast, useDebounced, useList, useQueryState, type Column } from '../ui';
import { send } from '@/lib/admin-api';
import { ROLE_LABEL, ROLE_TEXT } from '@/lib/admin-schemas';
import { ROLES, type Role } from '@/lib/constants';
import { dateTime } from '@/lib/format';
import type { StaffView } from '@/server/admin/content-users';
import type { Errors } from './kit';

const ROLE = Object.fromEntries(ROLES.map((r) => [r, [ROLE_LABEL[r], ROLE_TEXT[r]]])) as Record<Role, [string, string]>;
type Secret = { email: string; password: string };
export default function Users({ me }: { me: string }) {
  const [f, setF, ready] = useQueryState({ q: '', status: '', page: '1' });
  const q = useDebounced(f.q);
  const list = useList<StaffView>(ready ? `/api/admin/users?${new URLSearchParams({ q, status: f.status, page: f.page })}` : '');
  const [editing, setEditing] = useState<StaffView | 'new' | null>(null);
  const [secret, setSecret] = useState<Secret | null>(null);
  const columns: Column<StaffView>[] = [
    { key: 'name', label: 'Name', primary: true, render: (u) => <span className="font-semibold">{u.name}{u.id === me && ' (you)'}<span className="block text-xs font-normal text-slate [overflow-wrap:anywhere]">{u.email}</span></span> },
    { key: 'role', label: 'Role', render: (u) => ROLE[u.role as Role]?.[0] ?? u.role },
    { key: 'status', label: 'Status', render: (u) => <StatusPill status={u.active ? 'active' : 'inactive'} /> },
    { key: 'last', label: 'Last sign-in', render: (u) => (u.lastLoginAt ? dateTime(u.lastLoginAt) : 'Never') },
  ];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="flex w-full sm:w-auto sm:min-w-60 sm:flex-1"><SearchInput label="Search staff" value={f.q} onChange={(v) => setF({ q: v, page: '1' })} /></div>
        <select aria-label="Status" className="afield w-auto" value={f.status} onChange={(e) => setF({ status: e.target.value, page: '1' })}><option value="">All staff</option><option value="active">Active</option><option value="inactive">Inactive</option></select>
        <button type="button" className="abtn abtn-primary" onClick={() => setEditing('new')}><Plus size={17} aria-hidden />Add staff</button>
      </div>
      <DataTable caption="Staff" columns={columns} list={list} rowKey={(u) => u.id} onPage={(p) => setF({ page: String(p) })} empty="Nobody matches."
        actions={(u) => <>
          <button type="button" className="abtn" aria-label={`Edit ${u.name}`} onClick={() => setEditing(u)}>Edit</button>
          {u.id !== me && <>
            <ConfirmButton tone="normal" ariaLabel={`Reset password for ${u.name}`} title={`Reset the password for ${u.name}?`} text="They are signed out everywhere and the old password stops working. You get a temporary password to pass on." confirmLabel="Reset password" onConfirm={async () => { const r = await send<{ user: StaffView; password: string }>(`/api/admin/users/${u.id}/password`, 'POST'); setSecret({ email: r.user.email, password: r.password }); }}>Reset password</ConfirmButton>
            {u.active ? <ConfirmButton ariaLabel={`Deactivate ${u.name}`} title={`Deactivate ${u.name}?`} text="They are signed out at once and cannot sign in again until you reactivate them. Their past actions stay in the audit log." confirmLabel="Deactivate" onConfirm={async () => { await send(`/api/admin/users/${u.id}`, 'PATCH', { active: false }); toast('Deactivated'); list.reload(); }}>Deactivate</ConfirmButton>
              : <ConfirmButton tone="normal" ariaLabel={`Reactivate ${u.name}`} title={`Reactivate ${u.name}?`} text="They can sign in again with their password." confirmLabel="Reactivate" onConfirm={async () => { await send(`/api/admin/users/${u.id}`, 'PATCH', { active: true }); toast('Reactivated'); list.reload(); }}>Reactivate</ConfirmButton>}
          </>}
        </>} />
      <section className="apanel p-5"><h2 className="text-base font-bold">What each role can do</h2><dl className="mt-3 space-y-2 text-sm">{Object.values(ROLE).map(([name, text]) => <div key={name} className="sm:flex sm:gap-4"><dt className="w-24 shrink-0 font-semibold">{name}</dt><dd className="text-slate">{text}</dd></div>)}</dl></section>
      {editing && <StaffModal key={editing === 'new' ? 'new' : editing.id} user={editing === 'new' ? null : editing} self={editing !== 'new' && editing.id === me} onClose={() => setEditing(null)} onSaved={(s) => { setEditing(null); if (s) setSecret(s); list.reload(); }} />}
      <Modal open={secret !== null} onClose={() => setSecret(null)} size="sm" title="Temporary password" footer={<button type="button" className="abtn abtn-dark" onClick={() => setSecret(null)}>I have saved it</button>}>
        {secret && <div className="space-y-4 text-sm leading-relaxed"><p>For <strong className="[overflow-wrap:anywhere]">{secret.email}</strong>. It is shown only once and is not stored anywhere readable.</p><Secret value={secret.password} /><p>Pass it on privately. They sign in at /admin/login and should change it straight away at /admin/account.</p></div>}
      </Modal>
    </div>
  );
}
function Secret({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return <div className="flex items-center gap-2 rounded-lg border border-line bg-[#f6f9f9] p-2 pl-4"><code data-testid="temporary-password" className="min-w-0 flex-1 text-base font-semibold [overflow-wrap:anywhere] select-all">{value}</code><button type="button" className="abtn" onClick={() => navigator.clipboard.writeText(value).then(() => setCopied(true), () => toast('Select the password and copy it by hand', 'error'))}>{copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}{copied ? 'Copied' : 'Copy'}</button></div>;
}
function StaffModal({ user, self, onClose, onSaved }: { user: StaffView | null; self: boolean; onClose: () => void; onSaved: (s?: Secret) => void }) {
  const [v, setV] = useState({ name: user?.name ?? '', email: user?.email ?? '', phone: user?.phone ?? '', role: (user?.role ?? 'editor') as Role });
  const [errors, setErrors] = useState<Errors>({});
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true); setErrors({}); setProblem('');
    try {
      if (user) { await send(`/api/admin/users/${user.id}`, 'PATCH', { name: v.name, phone: v.phone, ...(self ? {} : { role: v.role }) }); toast('Saved'); onSaved(); }
      else { const r = await send<{ user: StaffView; password: string }>('/api/admin/users', 'POST', v); onSaved({ email: r.user.email, password: r.password }); }
    } catch (e) { setErrors(fieldErrors(e)); setProblem((e as Error).message); setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={user ? `Edit ${user.name}` : 'Add staff'} footer={<><button type="button" className="abtn" onClick={onClose}>Cancel</button><SubmitButton form="staff-form" busy={busy}>{user ? 'Save' : 'Create account'}</SubmitButton></>}>
      <form id="staff-form" noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <Field label="Full name" required maxLength={100} value={v.name} error={errors.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
        <Field label="Email" type="email" required readOnly={Boolean(user)} autoComplete="off" value={v.email} error={errors.email} hint={user ? 'The sign-in email cannot be changed.' : 'They sign in with this.'} onChange={(e) => setV({ ...v, email: e.target.value })} />
        <Field label="Phone" type="tel" value={v.phone} error={errors.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />
        <Field as="select" label="Role" disabled={self} value={v.role} error={errors.role} hint={self ? 'You cannot change your own role.' : `${ROLE[v.role][1]}${user && user.role !== v.role ? ' Changing the role signs them out.' : ''}`} onChange={(e) => setV({ ...v, role: e.target.value as Role })}>{(Object.keys(ROLE) as Role[]).map((r) => <option key={r} value={r}>{ROLE[r][0]}</option>)}</Field>
        {problem && <p role="alert" className="error">{problem}</p>}
      </form>
    </Modal>
  );
}
