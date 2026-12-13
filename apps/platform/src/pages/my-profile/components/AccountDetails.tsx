// apps/platform/src/pages/my-profile/components/AccountDetails.tsx (new)
import { useState, type FormEvent } from 'react';
import { changeEmail, changePassword } from '../../../services/account';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

const inputClass =
  'w-full rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-electric-blue focus:ring-2 focus:ring-electric-blue/20 focus:outline-none';

interface Message {
  tone: 'success' | 'error';
  text: string;
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        placeholder={label}
        aria-label={label}
        value={value}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputClass} pr-11`}
      />
      <button
        type="button"
        onClick={() => setVisible(!visible)}
        aria-label={visible ? `Hide ${label}` : `Show ${label}`}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant"
      >
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
          {visible ? 'visibility_off' : 'visibility'}
        </span>
      </button>
    </div>
  );
}

interface AccountDetailsProps {
  email: string;
  isEmailConfirmed: boolean;
}

export function AccountDetails({ email, isEmailConfirmed }: AccountDetailsProps) {
  const [newEmail, setNewEmail] = useState('');
  const [emailMessage, setEmailMessage] = useState<Message | null>(null);
  const [isEmailBusy, setIsEmailBusy] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMessage, setPasswordMessage] = useState<Message | null>(null);
  const [isPasswordBusy, setIsPasswordBusy] = useState(false);

  async function handleEmailUpdate() {
    const value = newEmail.trim().toLowerCase();
    setEmailMessage(null);

    if (!EMAIL_PATTERN.test(value)) {
      setEmailMessage({ tone: 'error', text: 'Enter a valid email address.' });
      return;
    }

    if (value === email.toLowerCase()) {
      setEmailMessage({ tone: 'error', text: 'That is already your email address.' });
      return;
    }

    setIsEmailBusy(true);

    try {
      await changeEmail(value);
      setNewEmail('');
      setEmailMessage({
        tone: 'success',
        text: 'We sent a confirmation link to your new email. Your email changes after you confirm it.',
      });
    } catch (err) {
      setEmailMessage({
        tone: 'error',
        text: err instanceof Error ? err.message : 'We could not update your email.',
      });
    } finally {
      setIsEmailBusy(false);
    }
  }

  async function handlePasswordUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordMessage(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordMessage({ tone: 'error', text: 'Fill in all three password fields.' });
      return;
    }

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setPasswordMessage({ tone: 'error', text: `Use at least ${MIN_PASSWORD_LENGTH} characters.` });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordMessage({ tone: 'error', text: 'The new passwords do not match.' });
      return;
    }

    if (newPassword === currentPassword) {
      setPasswordMessage({ tone: 'error', text: 'Choose a password different from your current one.' });
      return;
    }

    setIsPasswordBusy(true);

    try {
      await changePassword(email, currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMessage({ tone: 'success', text: 'Password updated.' });
    } catch (err) {
      setPasswordMessage({
        tone: 'error',
        text: err instanceof Error ? err.message : 'We could not update your password.',
      });
    } finally {
      setIsPasswordBusy(false);
    }
  }

  const messageClass = (tone: Message['tone']) =>
    `font-body text-body-sm ${tone === 'success' ? 'text-success' : 'text-light-error'}`;

  return (
    <section className="flex flex-col gap-6 border-t border-light-outline-variant/70 pt-6">
      <h2 className="font-headline text-headline-sm text-light-primary">Account Details</h2>

      {/* Email */}
      <div className="flex flex-col gap-3 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-title text-title-md text-light-primary">Change Email Address</h3>
          <span
            className={`rounded-full px-2.5 py-0.5 font-label text-label-md ${
              isEmailConfirmed ? 'bg-sky-tint text-success' : 'bg-sky-tint text-warning'
            }`}
          >
            {isEmailConfirmed ? 'Verified' : 'Not verified'}
          </span>
        </div>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Current email: <span className="font-medium text-light-primary">{email}</span>
        </p>
        <input
          type="email"
          placeholder="Enter new email address"
          aria-label="New email address"
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
          className={inputClass}
        />
        {emailMessage && <p className={messageClass(emailMessage.tone)}>{emailMessage.text}</p>}
        <button
          type="button"
          onClick={handleEmailUpdate}
          disabled={isEmailBusy}
          className="self-start rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2 font-label text-label-md text-light-primary hover:bg-light-surface-container-low disabled:opacity-60"
        >
          {isEmailBusy ? 'Sending…' : 'Update Email'}
        </button>
      </div>

      {/* Password */}
      <form
        onSubmit={handlePasswordUpdate}
        className="flex flex-col gap-3 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-4"
        noValidate
      >
        <h3 className="font-title text-title-md text-light-primary">Change Password</h3>
        <PasswordField id="cur-pw" label="Current password" value={currentPassword} onChange={setCurrentPassword} autoComplete="current-password" />
        <PasswordField id="new-pw" label="New password" value={newPassword} onChange={setNewPassword} autoComplete="new-password" />
        <PasswordField id="conf-pw" label="Confirm new password" value={confirmPassword} onChange={setConfirmPassword} autoComplete="new-password" />
        {passwordMessage && <p className={messageClass(passwordMessage.tone)}>{passwordMessage.text}</p>}
        <button
          type="submit"
          disabled={isPasswordBusy}
          className="self-start rounded-full bg-light-primary px-5 py-2.5 font-label text-label-md text-light-on-primary hover:bg-light-primary-container disabled:opacity-60"
        >
          {isPasswordBusy ? 'Updating…' : 'Update Password'}
        </button>
      </form>
    </section>
  );
}