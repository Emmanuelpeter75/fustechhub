// apps/platform/src/pages/my-profile/index.tsx (replace)
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMyProfile } from '../../hooks/useMyProfile';
import { notifyProfileChanged } from '../../lib/profileEvents';
import { ShareButton } from '../../components/ShareButton';
import { CampusBadge } from '../../components/CampusBadge';
import { setAnonymousMode, setWhatsappVisible, signOutUser } from '../../services/account';
import { AccountDetails } from './components/AccountDetails';
import { EditProfileForm } from './components/EditProfileForm';
import { ToggleSwitch } from './components/ToggleSwitch';

const sectionHeading = 'font-headline text-headline-sm text-light-primary';
const card = 'rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest';

export default function MyProfilePage() {
  const navigate = useNavigate();
  const { session, profile, avatarUrl, whatsappNumber, error, isLoading, reload } = useMyProfile();

  const [isEditing, setIsEditing] = useState(false);
  const [busyToggle, setBusyToggle] = useState<'whatsapp' | 'anonymous' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);

  if (isLoading) {
    return <p className="py-10 text-center font-body text-body-md text-light-on-surface-variant">Loading your profile…</p>;
  }

  if (error || !session || !profile) {
    return (
      <div className={`${card} mx-auto flex max-w-xl flex-col items-center gap-4 p-6 text-center`}>
        <h1 className={sectionHeading}>
          {error ? 'We could not load your profile' : 'Finish setting up your profile'}
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          {error ?? 'Complete your profile to see your details here.'}
        </p>
        {error ? (
          <button
            type="button"
            onClick={() => void reload()}
            className="rounded-full bg-electric-blue px-5 py-2.5 font-label text-label-lg text-light-on-primary"
          >
            Try again
          </button>
        ) : (
          <Link
            to="/profile-setup"
            className="rounded-full bg-electric-blue px-5 py-2.5 font-label text-label-lg text-light-on-primary"
          >
            Complete profile
          </Link>
        )}
      </div>
    );
  }

  const userId = session.user.id;
  const isAnonymous = profile.anonymous_mode;
  const hobbies = profile.hobbies ?? [];
  const academicLine = [profile.department, profile.level, profile.gender].filter(Boolean).join(' · ');

  async function handleToggle(kind: 'whatsapp' | 'anonymous', next: boolean) {
    setBusyToggle(kind);
    setActionError(null);

    try {
      if (kind === 'whatsapp') {
        await setWhatsappVisible(userId, next);
      } else {
        await setAnonymousMode(userId, next);
      }
      notifyProfileChanged();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'We could not update that setting.');
    } finally {
      setBusyToggle(null);
    }
  }

  async function handleSignOut() {
    setIsSigningOut(true);
    setActionError(null);

    try {
      await signOutUser();
      navigate('/login', { replace: true });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'We could not log you out.');
      setIsSigningOut(false);
    }
  }

  if (isEditing) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-6 pb-8">
        <div className="flex items-center gap-3">
          <h1 className="font-headline text-headline-md text-light-primary">Edit Profile</h1>
        </div>

        <EditProfileForm
          profile={profile}
          avatarUrl={avatarUrl}
          whatsappNumber={whatsappNumber}
          onCancel={() => setIsEditing(false)}
          onSaved={() => {
            setIsEditing(false);
            notifyProfileChanged();
          }}
        />

        <AccountDetails email={session.user.email ?? ''} isEmailConfirmed={Boolean(session.user.email_confirmed_at)} />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-8 pb-8">
      {/* My Profile: always the owner's real information */}
      <section aria-labelledby="profile-heading" className="flex flex-col gap-5">
        <div className="flex items-center justify-between gap-3">
          <h1 id="profile-heading" className="font-headline text-headline-lg-mobile text-light-primary">
            My Profile
          </h1>
          <ShareButton
            url={`${window.location.origin}/share/student/${session.user.id}`}
            title="My FUSTECHHub profile"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-primary"
          />
        </div>

        <div className={`${card} flex flex-col gap-4 p-5`}>
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-light-outline-variant bg-light-surface-container">
              {avatarUrl ? (
                <img loading="lazy" decoding="async" src={avatarUrl} alt={profile.full_name} className="h-full w-full object-cover" />
              ) : (
                <span className="material-symbols-outlined text-[28px] text-light-on-surface-variant" aria-hidden="true">
                  person
                </span>
              )}
            </div>
            <div className="flex min-w-0 flex-col gap-0.5">
              <h2 className="truncate font-headline text-headline-sm text-light-primary">{profile.full_name}</h2>
              {profile.username && (
                <p className="font-body text-body-sm text-light-on-surface-variant">@{profile.username}</p>
              )}
              <CampusBadge campus={profile.campus} />
            </div>
          </div>

          {/* Profiles created before campuses were added must pick one. */}
          {!profile.campus && (
            <div role="status" className="flex flex-col gap-2 rounded-xl border border-warning/40 bg-light-surface-container-low p-3.5">
              <p className="font-label text-label-md text-light-primary">Add your campus</p>
              <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
                Choose YABATECH, LASUED or LASU EPE so other students know where you are.
              </p>
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="w-fit rounded-full bg-electric-blue px-4 py-2 font-label text-label-md text-light-on-primary hover:bg-electric-blue-hover"
              >
                Choose campus
              </button>
            </div>
          )}

          <div className="flex flex-col gap-1 rounded-xl bg-light-surface-container-low p-3.5">
            <p className="font-label text-label-md text-light-primary">{profile.faculty}</p>
            {academicLine && <p className="font-body text-body-sm text-light-on-surface-variant">{academicLine}</p>}
          </div>

          {profile.bio && <p className="font-body text-body-md text-pretty text-light-on-surface">{profile.bio}</p>}

          {hobbies.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant">Hobbies &amp; Interests</span>
              <div className="flex flex-wrap gap-1.5">
                {hobbies.map((hobby) => (
                  <span key={hobby} className="rounded-full bg-sky-tint px-3 py-1 font-label text-label-md text-light-secondary">
                    {hobby}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Existing Anonymous Mode text: shown only while the mode is on. It does not change the owner's details above. */}
          {isAnonymous && (
            <div className="flex items-start gap-2 rounded-xl border border-light-secondary-container bg-sky-tint p-3">
              <span className="material-symbols-outlined mt-0.5 shrink-0 text-[18px] text-light-secondary" aria-hidden="true">
                visibility_off
              </span>
              <p className="font-body text-body-sm text-pretty text-light-on-secondary-container">
                Anonymous Mode is ON. Other students only see Anonymous Student, your faculty, and your academic level.
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-electric-blue py-3 font-label text-label-lg text-light-on-primary hover:bg-electric-blue-hover"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
            <span>Edit Profile</span>
          </button>
        </div>
      </section>

      {/* Privacy & Connections */}
      <section aria-labelledby="privacy-heading" className="flex flex-col gap-3">
        <h2 id="privacy-heading" className={sectionHeading}>Privacy &amp; Connections</h2>

        <div className={`${card} divide-y divide-light-outline-variant/60`}>
          <div className="flex items-start justify-between gap-3 p-4">
            <div className="flex min-w-0 items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-tint">
                <span className="material-symbols-outlined text-[20px] text-electric-blue" aria-hidden="true">chat</span>
              </div>
              <div className="flex min-w-0 flex-col gap-0.5">
                <div className="flex items-center gap-2">
                  <h3 className="font-title text-title-md text-light-primary">WhatsApp Connection</h3>
                  <span className={`font-label text-label-md ${profile.whatsapp_visible ? 'text-success' : 'text-light-on-surface-variant'}`}>
                    {profile.whatsapp_visible ? 'ON' : 'OFF'}
                  </span>
                </div>
                <p className="font-body text-body-sm text-pretty text-light-on-surface-variant">
                  Allow other students to connect with you through WhatsApp.
                </p>
              </div>
            </div>
            <ToggleSwitch
              label="Toggle WhatsApp Connection"
              checked={profile.whatsapp_visible}
              disabled={busyToggle !== null}
              onChange={(next) => void handleToggle('whatsapp', next)}
            />
          </div>

          <div className="flex items-start justify-between gap-3 p-4">
            <div className="flex min-w-0 items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-light-surface-container-low">
                <span className="material-symbols-outlined text-[20px] text-light-primary" aria-hidden="true">visibility_off</span>
              </div>
              <div className="flex min-w-0 flex-col gap-0.5">
                <div className="flex items-center gap-2">
                  <h3 className="font-title text-title-md text-light-primary">Anonymous Mode</h3>
                  <span className={`font-label text-label-md ${isAnonymous ? 'text-electric-blue' : 'text-light-on-surface-variant'}`}>
                    {isAnonymous ? 'ON' : 'OFF'}
                  </span>
                </div>
                <p className="font-body text-body-sm text-pretty text-light-on-surface-variant">
                  Control how your identity appears to other students.
                </p>
              </div>
            </div>
            <ToggleSwitch
              label="Toggle Anonymous Mode"
              checked={isAnonymous}
              disabled={busyToggle !== null}
              onChange={(next) => void handleToggle('anonymous', next)}
            />
          </div>

          <div className="flex items-start gap-3 p-4">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-light-surface-container-low">
              <span className="material-symbols-outlined text-[20px] text-light-on-surface-variant" aria-hidden="true">verified_user</span>
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-title text-title-md text-light-primary">Account Verification</h3>
                <span className="shrink-0 rounded-full bg-sky-tint px-2.5 py-0.5 font-label text-label-md text-light-secondary">
                  Coming Soon
                </span>
              </div>
              <p className="font-body text-body-sm text-pretty text-light-on-surface-variant">
                Verify your student identity using your official FUSTECH student email when institutional email verification becomes available.
              </p>
            </div>
          </div>
        </div>

        {actionError && <p role="alert" className="font-body text-body-sm text-light-error">{actionError}</p>}
      </section>

      {/* Account */}
      <section aria-labelledby="account-heading" className="flex flex-col gap-3">
        <h2 id="account-heading" className={sectionHeading}>Account</h2>
        <div className={`${card} p-2`}>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={isSigningOut}
            className="flex w-full items-center justify-between rounded-xl px-3.5 py-3 font-label text-label-lg text-light-error transition-colors duration-state-change hover:bg-light-error-container/40 disabled:opacity-60"
          >
            <span className="inline-flex items-center gap-2.5">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">logout</span>
              <span>{isSigningOut ? 'Logging out…' : 'Log Out'}</span>
            </span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_right</span>
          </button>
        </div>
      </section>
    </div>
  );
}