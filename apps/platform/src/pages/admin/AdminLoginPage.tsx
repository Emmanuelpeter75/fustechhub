import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell from '../../components/auth/AuthShell';
import { adminSignIn, isAdminSession } from '../../services/adminAuth';
import { errorClass, inputClass, labelClass, primaryButton } from '../../lib/ui';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminKey, setAdminKey] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    isAdminSession().then((ok) => {
      if (ok) navigate('/admin', { replace: true });
    });
  }, [navigate]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!email.trim() || !password || !adminKey) {
      setError('Enter your email, password and Admin Key.');
      return;
    }
    setBusy(true);
    try {
      await adminSignIn(email, password, adminKey);
      navigate('/admin', { replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      headerRight={<Link to="/" className="font-label text-label-md text-light-on-primary-container hover:text-light-on-primary">Back to Home</Link>}
    >
      <div className="flex flex-col gap-1.5">
        <h1 className="font-headline text-headline-lg-mobile text-light-primary text-balance">Admin Login</h1>
        <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
          Sign in with your admin account and Admin Key.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="admin-email" className={labelClass}>Email address</label>
          <input id="admin-email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="admin-password" className={labelClass}>Password</label>
          <input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="admin-key" className={labelClass}>Admin Key</label>
          <input id="admin-key" type="password" autoComplete="off" value={adminKey} onChange={(e) => setAdminKey(e.target.value)} className={inputClass} />
        </div>
        {error ? <p role="alert" className={errorClass}>{error}</p> : null}
        <button type="submit" disabled={busy} className={`${primaryButton} w-full`}>{busy ? 'Signing in…' : 'Sign In'}</button>
      </form>
    </AuthShell>
  );
}
