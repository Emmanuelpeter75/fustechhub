import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@fustechhub/shared';
import AgentAuthShell, { AgentErrorBox, PasswordField, agentSubmit } from './AgentAuthShell';
import { MIN_PASSWORD_LENGTH } from '../../services/agent';
import { passwordUpdateMessage } from '../../services/auth';

// Opened from the reset email. Supabase signs the visitor in with a recovery session, then they pick a new password.
export default function AgentResetPasswordPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [checked, setChecked] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) { setReady(Boolean(data.session)); setChecked(true); }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (active && (event === 'PASSWORD_RECOVERY' || session)) { setReady(true); setChecked(true); }
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < MIN_PASSWORD_LENGTH) { setError(`Your password must be at least ${MIN_PASSWORD_LENGTH} characters.`); return; }
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      setBusy(false);
      setError(passwordUpdateMessage(updateError));
      return;
    }
    await supabase.auth.signOut();
    navigate('/agent/login?reset=1', { replace: true });
  }

  return (
    <AgentAuthShell headerLink={{ to: '/agent/login', label: 'Sign In' }}>
      <h1 className="font-headline text-headline-md text-light-primary">Choose a New Password</h1>
      {!checked ? <p className="font-body text-body-md text-light-on-surface-variant">Loading…</p> : null}
      {checked && !ready ? (
        <>
          <AgentErrorBox message="This reset link is no longer valid. Please request a new one." />
          <Link to="/agent/forgot-password" className="font-label text-label-md text-electric-blue hover:underline">Request a new link</Link>
        </>
      ) : null}
      {ready ? (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          {error ? <AgentErrorBox message={error} /> : null}
          <PasswordField id="new-password" label="New Password" value={password} onChange={setPassword} placeholder="At least 8 characters" autoComplete="new-password" />
          <PasswordField id="confirm-new-password" label="Confirm New Password" value={confirm} onChange={setConfirm} autoComplete="new-password" />
          <button type="submit" disabled={busy} className={agentSubmit}>{busy ? 'Saving…' : 'Update Password'}</button>
        </form>
      ) : null}
    </AgentAuthShell>
  );
}
