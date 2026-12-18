import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthShell from '../../components/auth/AuthShell';
import { db } from '@fustechhub/shared';
import { sendPasswordReset, signInWithEmail } from '../../services/auth';
import { getMyProfile } from '../../services/profiles';
import { signOutIfSuspended } from '../../services/accountStatus';

const inputClass =
  'w-full rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-3 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-electric-blue focus:ring-2 focus:ring-electric-blue/20 focus:outline-none';
const labelClass = 'font-label text-label-md text-light-primary';
const errorClass = 'font-body text-body-sm text-light-error';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function validate(): Record<string, string> {
    const next: Record<string, string> = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Enter a valid email address.';
    if (!password) next.password = 'Please enter your password.';
    return next;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setNotice(null);

    const validation = validate();
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setIsSubmitting(true);
    try {
      const userId = await signInWithEmail(email, password);

      // An agent who signs in here goes to the Agent Portal instead of student setup.
      const { data: isAgent } = await db.rpc('is_agent');
      if (isAgent === true) {
        navigate('/agent', { replace: true });
        return;
      }

      if (await signOutIfSuspended()) {
        navigate('/account-suspended', { replace: true });
        return;
      }

      const profile = await getMyProfile(userId);

      // Students who haven't finished their profile go to setup first
      navigate(profile?.profile_completed_at ? (from && from.startsWith('/') ? from : '/') : '/profile-setup', { replace: true });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleForgotPassword() {
    setFormError(null);
    setNotice(null);

    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setErrors({ email: 'Enter your email above, then tap Forgot password.' });
      return;
    }

    try {
      await sendPasswordReset(email);
      setNotice('If this email is connected to a FUSTECHHub account, check your email for a reset link.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'We could not send a reset email.');
    }
  }

  return (
    <AuthShell>
      <div className="flex flex-col gap-1.5">
        <h1 className="font-headline text-headline-lg-mobile text-light-primary text-balance">
          Welcome back
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
          Sign in to continue your FUSTECHHub experience.
        </p>
      </div>

      <div className="rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-5">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="signin-email" className={labelClass}>Email address</label>
            <input
              id="signin-email"
              type="email"
              autoComplete="email"
              placeholder="you@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
            {errors.email && <p className={errorClass}>{errors.email}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="signin-password" className={labelClass}>Password</label>
              <button
                type="button"
                onClick={handleForgotPassword}
                className="font-label text-label-md text-electric-blue hover:underline"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <input
                id="signin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${inputClass} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-primary p-1"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {showPassword ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
            {errors.password && <p className={errorClass}>{errors.password}</p>}
          </div>

          {notice && <p role="status" className="font-body text-body-sm text-success">{notice}</p>}
          {formError && <p role="alert" className={errorClass}>{formError}</p>}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-full bg-electric-blue text-light-on-primary py-3.5 font-label text-label-lg transition-colors duration-state-change hover:bg-electric-blue-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue mt-1 disabled:opacity-60"
          >
            {isSubmitting ? 'Signing in…' : 'Sign In'}
          </button>
        </form>
      </div>

      <p className="font-body text-body-md text-light-on-surface-variant text-center">
        Don&apos;t have an account?{' '}
        <Link to="/sign-up" className="font-label text-label-lg text-electric-blue hover:underline">
          Create account
        </Link>
      </p>
    </AuthShell>
  );
}