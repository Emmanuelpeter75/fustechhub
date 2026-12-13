import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AgentAuthShell, {
  AgentErrorBox, PasswordField, agentInput, agentLabel, agentSubmit,
} from './AgentAuthShell';
import { MIN_PASSWORD_LENGTH, registerAgent } from '../../services/agent';

export default function AgentRegisterPage() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [agency, setAgency] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!fullName.trim() || !/^\S+@\S+\.\S+$/.test(email.trim()) || phone.trim().length < 7) {
      setError('Please complete all required fields with a valid email and phone number.');
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Your password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match. Please re-enter your password.');
      return;
    }
    setBusy(true);
    try {
      await registerAgent({ fullName, agency, email, phone, password });
      navigate('/agent/verify', { replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AgentAuthShell headerLink={{ to: '/agent/login', label: 'Sign In' }} maxWidth="max-w-lg">
      <div className="flex flex-col gap-1.5">
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-sky-tint px-3 py-1 font-label text-label-sm text-light-secondary">
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">apartment</span>
          <span>FUSTECH Epe &amp; LASU Epe</span>
        </span>
        <h1 className="font-headline text-headline-md text-light-primary">Create Agent Account</h1>
        <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
          Register to submit and manage student accommodation listings on FUSTECHHub. No student account required.
        </p>
      </div>

      {error ? <AgentErrorBox message={error} /> : null}

      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="full-name" className={agentLabel}>Full Name</label>
          <input id="full-name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Adewale Ogunleye" autoComplete="name" className={agentInput} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="agency" className={agentLabel}>
            Business / Agency Name <span className="font-body text-body-sm text-light-on-surface-variant">(Optional)</span>
          </label>
          <input id="agency" value={agency} onChange={(e) => setAgency(e.target.value)} placeholder="e.g. Epe Prime Hostels" className={agentInput} />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className={agentLabel}>Email Address</label>
            <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="adewale@example.com" autoComplete="email" className={agentInput} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="phone" className={agentLabel}>Phone Number</label>
            <input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0803 000 0000" autoComplete="tel" className={agentInput} />
            <span className="font-body text-body-sm text-light-on-surface-variant">Contact info only; no SMS verification.</span>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <PasswordField id="password" label="Password" value={password} onChange={setPassword} placeholder="At least 8 characters" autoComplete="new-password" />
          <PasswordField id="confirm-password" label="Confirm Password" value={confirm} onChange={setConfirm} placeholder="Re-enter password" autoComplete="new-password" />
        </div>
        <button type="submit" disabled={busy} className={`${agentSubmit} mt-2`}>{busy ? 'Creating account…' : 'Create Account'}</button>
      </form>

      <div className="border-t border-light-outline-variant/60 pt-4 text-center">
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Already have an agent account?{' '}
          <Link to="/agent/login" className="font-label text-electric-blue hover:underline">Sign in here</Link>
        </p>
      </div>
    </AgentAuthShell>
  );
}
