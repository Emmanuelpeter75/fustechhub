import { useState, type FormEvent } from 'react';
import { LogoutDialog } from './LogoutDialog';
import { cardClass, dangerButton, errorClass, inputClass, labelClass, primaryButton } from '../../lib/ui';
import { changeAdminKey } from '../../services/adminAuth';

export default function AdminSettingsPage() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    if (!current || !next || !confirm) return setError('Fill in all three fields.');
    if (next.length < 12) return setError('The new Admin Key must be at least 12 characters.');
    if (next !== confirm) return setError('The new keys do not match.');
    setBusy(true);
    try {
      await changeAdminKey(current, next);
      setCurrent(''); setNext(''); setConfirm('');
      setSuccess('Admin Key updated.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not update the key.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <section className={cardClass}>
        <h2 className="mb-4 font-headline text-title-md text-light-primary">Change Admin Key</h2>
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          {[
            ['Current Admin Key', current, setCurrent, 'current-key'],
            ['New Admin Key', next, setNext, 'new-key'],
            ['Confirm New Admin Key', confirm, setConfirm, 'confirm-key'],
          ].map(([label, value, setter, id]) => (
            <div key={id as string} className="flex flex-col gap-1.5">
              <label htmlFor={id as string} className={labelClass}>{label as string}</label>
              <input id={id as string} type="password" autoComplete="off" value={value as string} onChange={(e) => (setter as (v: string) => void)(e.target.value)} className={inputClass} />
            </div>
          ))}
          {error ? <p role="alert" className={errorClass}>{error}</p> : null}
          {success ? <p role="status" className="font-body text-body-sm text-success">{success}</p> : null}
          <button type="submit" disabled={busy} className={primaryButton}>{busy ? 'Updating…' : 'Update Key'}</button>
        </form>
      </section>

      <section className={cardClass}>
        <h2 className="mb-3 font-headline text-title-md text-light-primary">Logout</h2>
        <button type="button" className={`${dangerButton} w-full`} onClick={() => setLogoutOpen(true)}>Log out</button>
      </section>

      {logoutOpen ? <LogoutDialog onCancel={() => setLogoutOpen(false)} /> : null}
    </div>
  );
}
