import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell, { AuthNotice } from '../../components/auth/AuthShell';
import { useSession } from '../../hooks/useSession';
import { MIN_PASSWORD_LENGTH, updatePassword } from '../../services/auth';
import { getMyProfile } from '../../services/profiles';

const inputClass =
  'w-full rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-3 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-electric-blue focus:ring-2 focus:ring-electric-blue/20 focus:outline-none';
const labelClass = 'font-label text-label-md text-light-primary';
const errorClass = 'font-body text-body-sm text-light-error';

const headerRight = (
  <Link
    to="/login"
    className="font-label text-label-md text-light-on-primary-container hover:text-light-on-primary"
  >
    Back to Sign In
  </Link>
);

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const { session, isLoading } = useSession();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isLoading) {
    return (
      <AuthShell headerRight={headerRight}>
        <p role="status" className="font-body text-body-md text-light-on-surface-variant text-center">
          Checking your reset link…
        </p>
      </AuthShell>
    );
  }

  if (!session) {
    return (
      <AuthShell headerRight={headerRight}>
        <AuthNotice
          icon="link_off"
          title="This link has expired"
          description="Reset links work once and expire after a short time. Request a new one from the sign-in page."
        >
          <Link
            to="/login"
            className="w-full inline-flex items-center justify-center rounded-full bg-electric-blue text-light-on-primary py-3.5 font-label text-label-lg hover:bg-electric-blue-hover"
          >
            Back to sign in
          </Link>
        </AuthNotice>
      </AuthShell>
    );
  }

  const userId = session.user.id;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const validation: Record<string, string> = {};
    if (password.length < MIN_PASSWORD_LENGTH) {
      validation.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    if (confirmPassword !== password) validation.confirmPassword = 'Passwords do not match.';

    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setIsSubmitting(true);
    try {
      await updatePassword(password);
      const profile = await getMyProfile(userId);
      navigate(profile?.profile_completed_at ? '/' : '/profile-setup', { replace: true });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell headerRight={headerRight}>
      <div className="flex flex-col gap-1.5">
        <h1 className="font-headline text-headline-lg-mobile text-light-primary text-balance">
          Set a new password
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
          Choose a new password for your FUSTECHHub account.
        </p>
      </div>

      <div className="rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-5">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="reset-password" className={labelClass}>New password</label>
            <div className="relative">
              <input
                id="reset-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Create a new password"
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

          <div className="flex flex-col gap-1.5">
            <label htmlFor="reset-confirm" className={labelClass}>Confirm new password</label>
            <input
              id="reset-confirm"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Re-enter your new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={inputClass}
            />
            {errors.confirmPassword && <p className={errorClass}>{errors.confirmPassword}</p>}
          </div>

          {formError && <p role="alert" className={errorClass}>{formError}</p>}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-full bg-electric-blue text-light-on-primary py-3.5 font-label text-label-lg transition-colors duration-state-change hover:bg-electric-blue-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue disabled:opacity-60"
          >
            {isSubmitting ? 'Saving…' : 'Save new password'}
          </button>
        </form>
      </div>
    </AuthShell>
  );
}