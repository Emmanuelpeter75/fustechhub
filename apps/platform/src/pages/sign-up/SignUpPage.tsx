import { useDraftState } from '../../hooks/useDraftState';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell, { AuthNotice } from '../../components/auth/AuthShell';
import { MIN_PASSWORD_LENGTH, signUpWithEmail } from '../../services/auth';

const inputClass =
  'w-full rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-3 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-electric-blue focus:ring-2 focus:ring-electric-blue/20 focus:outline-none';
const passwordInputClass = `${inputClass} pr-11`;
const labelClass = 'font-label text-label-md text-light-primary';
const errorClass = 'font-body text-body-sm text-light-error';

const headerRight = (
  <Link
    to="/"
    className="font-label text-label-md text-light-on-primary-container hover:text-light-on-primary"
  >
    Back to Home
  </Link>
);

export default function SignUpPage() {
  const navigate = useNavigate();

  const [fullName, setFullName] = useDraftState('signup:fullName', '');
  const [email, setEmail] = useDraftState('signup:email', '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useDraftState('signup:accepted', false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState<string | null>(null);

  function validate(): Record<string, string> {
    const next: Record<string, string> = {};

    if (!fullName.trim()) next.fullName = 'Please enter your full name.';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Enter a valid email address.';
    if (password.length < MIN_PASSWORD_LENGTH) {
      next.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    if (confirmPassword !== password) next.confirmPassword = 'Passwords do not match.';
    if (!acceptedTerms) next.terms = 'Please accept the Terms of Service and Privacy Policy.';

    return next;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const validation = validate();
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setIsSubmitting(true);
    try {
      const { needsEmailConfirmation } = await signUpWithEmail({ fullName, email, password });

      if (needsEmailConfirmation) {
        setAwaitingConfirmation(email.trim());
      } else {
        navigate('/profile-setup', { replace: true });
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (awaitingConfirmation) {
    return (
      <AuthShell headerRight={headerRight}>
        <AuthNotice
          icon="mark_email_read"
          title="Check your email"
          description={`We sent a confirmation link to ${awaitingConfirmation}. Open it to verify your account, then sign in to set up your profile.`}
        >
          <Link
            to="/login"
            className="w-full inline-flex items-center justify-center rounded-full bg-electric-blue text-light-on-primary py-3.5 font-label text-label-lg hover:bg-electric-blue-hover"
          >
            Go to sign in
          </Link>
        </AuthNotice>
      </AuthShell>
    );
  }

  return (
    <AuthShell headerRight={headerRight}>
      <div className="flex flex-col gap-1.5">
        <h1 className="font-headline text-headline-lg-mobile text-light-primary text-balance">
          Create your account
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
          Join FUSTECHHub and connect with your campus community.
        </p>
      </div>

      <div className="rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-5">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="signup-name" className={labelClass}>Full name</label>
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              placeholder="e.g. Chidi Okafor"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputClass}
            />
            {errors.fullName && <p className={errorClass}>{errors.fullName}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="signup-email" className={labelClass}>Email address</label>
            <input
              id="signup-email"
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
            <label htmlFor="signup-password" className={labelClass}>Password</label>
            <div className="relative">
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Create a password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={passwordInputClass}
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
            <label htmlFor="signup-confirm" className={labelClass}>Confirm password</label>
            <div className="relative">
              <input
                id="signup-confirm"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={passwordInputClass}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-primary p-1"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {showConfirm ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
            {errors.confirmPassword && <p className={errorClass}>{errors.confirmPassword}</p>}
          </div>

          <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 rounded-sm border-light-outline-variant text-electric-blue focus:ring-electric-blue/30"
            />
            <span className="font-body text-body-sm text-light-on-surface-variant text-pretty">
              I agree to the{' '}
              <Link to="/terms" target="_blank" className="text-electric-blue hover:underline font-medium">Terms of Service</Link>{' '}
              and{' '}
              <Link to="/privacy" target="_blank" className="text-electric-blue hover:underline font-medium">Privacy Policy</Link>.
            </span>
          </label>
          {errors.terms && <p className={errorClass}>{errors.terms}</p>}

          {formError && <p role="alert" className={errorClass}>{formError}</p>}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-full bg-electric-blue text-light-on-primary py-3.5 font-label text-label-lg transition-colors duration-state-change hover:bg-electric-blue-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue disabled:opacity-60"
          >
            {isSubmitting ? 'Creating account…' : 'Create Account'}
          </button>
        </form>
      </div>

      <p className="font-body text-body-md text-light-on-surface-variant text-center">
        Already have an account?{' '}
        <Link to="/login" className="font-label text-label-lg text-electric-blue hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}