import { useState, type SubmitEvent } from 'react';
import { send } from '@/lib/admin-api';
import { Field, SubmitButton, fieldErrors } from '../ui';

export default function LoginForm({ next }: { next: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const submit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError(''); setFields({});
    try {
      await send('/api/auth/login', 'POST', { email: String(f.get('email')), password: String(f.get('password')) });
      location.assign(next);
    } catch (err) { setFields(fieldErrors(err)); setError((err as Error).message); setBusy(false); }
  };
  return (
    <form method="post" onSubmit={submit} className="space-y-4" noValidate>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm font-medium text-red-800">{error}</p>}
      <Field label="Email" name="email" type="email" autoComplete="username" error={fields.email} required />
      <Field label="Password" name="password" type="password" autoComplete="current-password" error={fields.password} required />
      <SubmitButton busy={busy} className="abtn abtn-primary w-full">Sign in</SubmitButton>
    </form>
  );
}
