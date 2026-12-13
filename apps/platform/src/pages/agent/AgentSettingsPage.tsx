import { useState, type FormEvent } from 'react';
import {
  MIN_PASSWORD_LENGTH, changeAgentEmail, changeAgentPassword, updateAgentAccount,
} from '../../services/agent';
import { AgentPageHeader } from './AgentLayout';
import { AgentErrorBox, PasswordField, agentInput, agentLabel } from './AgentAuthShell';
import { useAgent } from './RequireAgent';

const card = 'flex flex-col gap-4 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-5 sm:p-6';

export default function AgentSettingsPage() {
  const { account, setAccount } = useAgent();
  const [name, setName] = useState(account.name);
  const [agency, setAgency] = useState(account.agency_name ?? '');
  const [phone, setPhone] = useState(account.phone ?? '');
  const [email, setEmail] = useState(account.email);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);

    const wantsPassword = Boolean(current || next || confirm);
    if (wantsPassword) {
      if (!current) return setError('Enter your current password to change it.');
      if (next.length < MIN_PASSWORD_LENGTH) return setError(`Your new password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      if (next !== confirm) return setError('The new passwords do not match.');
    }
    const emailChanged = email.trim().toLowerCase() !== account.email.toLowerCase();
    if (emailChanged && !/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email address.');

    setBusy(true);
    try {
      const updated = await updateAgentAccount({ name, agency, phone });
      setAccount(updated);
      const notes = ['Account settings updated successfully.'];
      if (wantsPassword) {
        await changeAgentPassword(account.email, current, next);
        setCurrent(''); setNext(''); setConfirm('');
        notes.push('Your password was changed.');
      }
      if (emailChanged) {
        await changeAgentEmail(email);
        notes.push('We sent a confirmation link to your new email address. Your sign-in email changes once you confirm it.');
      }
      setMessage(notes.join(' '));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AgentPageHeader title="Account Settings" subtitle="Update your agent profile details and password" />
      <main className="flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 sm:p-6 lg:p-8">
        {message ? (
          <div role="status" className="flex items-center gap-2 rounded-xl bg-light-secondary-container px-4 py-3 font-label text-label-md text-light-on-secondary-container">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">check_circle</span>
            <span>{message}</span>
          </div>
        ) : null}
        {error ? <AgentErrorBox message={error} /> : null}

        <form onSubmit={save} className="flex flex-col gap-6" noValidate>
          <section className={card}>
            <h2 className="font-headline text-title-lg text-light-primary">Agent Profile</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="s-name" className={agentLabel}>Full Name</label>
                <input id="s-name" value={name} onChange={(e) => setName(e.target.value)} className={agentInput} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="s-agency" className={agentLabel}>Business / Agency Name</label>
                <input id="s-agency" value={agency} onChange={(e) => setAgency(e.target.value)} className={agentInput} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="s-email" className={agentLabel}>Email Address</label>
                <input id="s-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={agentInput} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="s-phone" className={agentLabel}>Contact Phone Number</label>
                <input id="s-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={agentInput} />
              </div>
            </div>
          </section>

          <section className={card}>
            <h2 className="font-headline text-title-lg text-light-primary">Change Password</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <PasswordField id="s-curr" label="Current Password" value={current} onChange={setCurrent} placeholder="Enter current password" autoComplete="current-password" />
              </div>
              <PasswordField id="s-new" label="New Password" value={next} onChange={setNext} placeholder="At least 8 characters" autoComplete="new-password" />
              <PasswordField id="s-conf" label="Confirm New Password" value={confirm} onChange={setConfirm} placeholder="Re-enter new password" autoComplete="new-password" />
            </div>
          </section>

          <div className="flex justify-end">
            <button type="submit" disabled={busy} className="rounded-xl bg-electric-blue px-6 py-2.5 font-label text-label-lg text-light-on-primary hover:bg-electric-blue-hover disabled:opacity-60">
              {busy ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </main>
    </>
  );
}
