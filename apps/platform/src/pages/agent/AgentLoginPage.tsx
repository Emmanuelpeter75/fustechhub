import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AgentAuthShell, { AgentErrorBox, PasswordField, agentInput, agentLabel, agentSubmit } from './AgentAuthShell';
import { EmailNotVerifiedError, signInAgent } from '../../services/agent';

export default function AgentLoginPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim()) || !password) {
      setError('Enter your email address and password.');
      return;
    }
    setBusy(true);
    try {
      await signInAgent(email, password);
      navigate('/agent', { replace: true });
    } catch (caught) {
      if (caught instanceof EmailNotVerifiedError) {
        navigate('/agent/verify', { replace: true });
        return;
      }
      setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AgentAuthShell headerLink={{ to: '/agent/register', label: 'Create Agent Account' }}>
      <div className="flex flex-col gap-1.5">
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-sky-tint px-3 py-1 font-label text-label-sm text-light-secondary">
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">real_estate_agent</span>
          <span>Agent Portal</span>
        </span>
        <h1 className="font-headline text-headline-md text-light-primary">Sign In</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Access your property listings and track Admin approval status.
        </p>
      </div>

      {params.get('verified') ? (
        <p role="status" className="rounded-xl bg-sky-tint px-4 py-2.5 font-label text-label-md text-light-secondary">
          Thanks for verifying your email. Sign in to continue.
        </p>
      ) : null}
      {params.get('reset') ? (
        <p role="status" className="rounded-xl bg-sky-tint px-4 py-2.5 font-label text-label-md text-light-secondary">
          Your password has been updated. Sign in with the new password.
        </p>
      ) : null}
      {error ? <AgentErrorBox message={error} /> : null}

      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="login-email" className={agentLabel}>Email Address</label>
          <input id="login-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="adewale.properties@gmail.com" autoComplete="email" className={agentInput} />
        </div>
        <PasswordField
          id="login-password" label="Password" value={password} onChange={setPassword}
          placeholder="Enter your password" autoComplete="current-password"
          link={<Link to="/agent/forgot-password" className="font-label text-label-sm text-electric-blue hover:underline">Forgot password?</Link>}
        />
        <button type="submit" disabled={busy} className={`${agentSubmit} mt-1`}>{busy ? 'Signing in…' : 'Sign In'}</button>
      </form>

      <div className="border-t border-light-outline-variant/60 pt-4 text-center">
        <p className="font-body text-body-sm text-light-on-surface-variant">
          New accommodation agent?{' '}
          <Link to="/agent/register" className="font-label text-electric-blue hover:underline">Create an Agent Account</Link>
        </p>
      </div>
    </AgentAuthShell>
  );
}
