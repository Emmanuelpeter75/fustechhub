import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AgentAuthShell, { AgentErrorBox } from './AgentAuthShell';
import { getPendingEmail, resendVerification } from '../../services/agent';

export default function AgentVerifyPage() {
  const navigate = useNavigate();
  const email = getPendingEmail();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function resend() {
    if (!email) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await resendVerification(email);
      setMessage(`A new verification link has been sent to ${email}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AgentAuthShell headerLink={{ to: '/agent/login', label: 'Continue to Login' }}>
      <div className="flex flex-col items-center gap-5 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-tint text-electric-blue">
          <span className="material-symbols-outlined text-[30px]" aria-hidden="true">mark_email_unread</span>
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="font-headline text-headline-md text-light-primary">Check Your Email</h1>
          <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
            {email ? (
              <>We sent a verification link to <span className="font-label text-light-primary">{email}</span>.</>
            ) : (
              <>We sent a verification link to the email address you registered with.</>
            )}
          </p>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-light-outline-variant bg-light-surface-container-low p-4 text-left">
          <span className="material-symbols-outlined mt-0.5 shrink-0 text-[20px] text-light-secondary" aria-hidden="true">verified_user</span>
          <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
            Email verification is required before you can access the Agent Dashboard or submit property listings.
          </p>
        </div>

        {message ? <p role="status" className="w-full rounded-xl bg-sky-tint px-4 py-2.5 font-label text-label-md text-light-secondary">{message}</p> : null}
        {error ? <div className="w-full text-left"><AgentErrorBox message={error} /></div> : null}

        <div className="flex w-full flex-col gap-3">
          <button
            type="button"
            onClick={resend}
            disabled={busy || !email}
            className="w-full rounded-xl bg-electric-blue py-3 font-label text-label-lg text-light-on-primary transition-colors hover:bg-electric-blue-hover disabled:opacity-60"
          >
            {busy ? 'Sending…' : 'Resend Verification Email'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/agent/register')}
            className="w-full rounded-xl bg-light-surface-container-low py-2.5 font-label text-label-md text-light-primary hover:bg-light-surface-container"
          >
            Change Email Address
          </button>
          {!email ? (
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Open this page right after registering to resend the email, or sign in to be reminded.
            </p>
          ) : null}
        </div>

        <div className="w-full border-t border-light-outline-variant/60 pt-3">
          <Link to="/agent/login" className="inline-flex items-center gap-1.5 font-label text-label-md text-electric-blue hover:underline">
            <span>Continue to Login</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
          </Link>
        </div>
      </div>
    </AgentAuthShell>
  );
}
