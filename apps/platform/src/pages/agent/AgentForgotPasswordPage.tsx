import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import AgentAuthShell, { AgentErrorBox, agentInput, agentLabel, agentSubmit } from './AgentAuthShell';
import { sendAgentPasswordReset } from '../../services/agent';

export default function AgentForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    setBusy(true);
    try {
      await sendAgentPasswordReset(email);
      setSent(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AgentAuthShell headerLink={{ to: '/agent/login', label: 'Sign In' }}>
      <div className="flex flex-col gap-1.5">
        <h1 className="font-headline text-headline-md text-light-primary">Reset Password</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Enter your agent account email and we will send you a link to choose a new password.
        </p>
      </div>
      {sent ? (
        <p role="status" className="rounded-xl bg-sky-tint px-4 py-3 font-body text-body-sm text-light-secondary">
          If this email is connected to a FUSTECHHub account, check your email for a reset link.
        </p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          {error ? <AgentErrorBox message={error} /> : null}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="reset-email" className={agentLabel}>Email Address</label>
            <input id="reset-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className={agentInput} />
          </div>
          <button type="submit" disabled={busy} className={agentSubmit}>{busy ? 'Sending…' : 'Send Reset Link'}</button>
        </form>
      )}
      <p className="text-center font-body text-body-sm text-light-on-surface-variant">
        <Link to="/agent/login" className="font-label text-electric-blue hover:underline">Back to sign in</Link>
      </p>
    </AgentAuthShell>
  );
}
