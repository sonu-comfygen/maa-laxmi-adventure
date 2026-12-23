import { useState, type SubmitEvent } from 'react';
import { send } from '@/lib/admin-api';
import { ROLE_LABEL, ROLE_TEXT } from '@/lib/admin-schemas';
import type { Role } from '@/lib/constants';
import { Field, Panel, SubmitButton, fieldErrors, toast } from '../ui';

export default function Account({ user }: { user: { name: string; email: string; role: Role } }) {
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState('');
  const submit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form), next = String(f.get('next'));
    setProblem(''); setErrors({});
    if (next !== String(f.get('again'))) { setErrors({ again: 'The two new passwords are different' }); return; }
    setBusy(true);
    try { await send('/api/auth/password', 'POST', { current: String(f.get('current')), next }); form.reset(); toast('Password changed. Other devices were signed out.'); }
    catch (err) { const list = fieldErrors(err); setErrors(list); if (!Object.keys(list).length) setProblem((err as Error).message); }
    setBusy(false);
  };
  return (
    <div className="grid max-w-4xl gap-5 lg:grid-cols-2 lg:items-start">
      <Panel title="Change your password">
        <form noValidate onSubmit={submit} className="space-y-4">
          <input type="email" name="username" autoComplete="username" value={user.email} readOnly hidden />
          <Field label="Current password" name="current" type="password" autoComplete="current-password" required error={errors.current} />
          <Field label="New password" name="next" type="password" autoComplete="new-password" required hint="At least 10 characters. A few random words work well." error={errors.next} />
          <Field label="New password again" name="again" type="password" autoComplete="new-password" required error={errors.again} />
          {problem && <p role="alert" className="error">{problem}</p>}
          <SubmitButton busy={busy}>Change password</SubmitButton>
        </form>
      </Panel>
      <Panel title="Your details"><dl className="space-y-3 text-sm">
        {[['Name', user.name], ['Email', user.email], ['Role', ROLE_LABEL[user.role]], ['What you can do', ROLE_TEXT[user.role]]].map(([k, v]) => <div key={k}><dt className="text-xs text-slate">{k}</dt><dd className="mt-0.5 font-medium [overflow-wrap:anywhere]">{v}</dd></div>)}
      </dl><p className="mt-4 text-xs leading-relaxed text-slate">An admin can change your name or role under Users.</p></Panel>
    </div>
  );
}
