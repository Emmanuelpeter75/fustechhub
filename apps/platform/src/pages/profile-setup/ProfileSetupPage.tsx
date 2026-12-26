// apps/platform/src/pages/profile-setup/ProfileSetupPage.tsx (new)
import { useDraftState, clearDrafts } from '../../hooks/useDraftState';
import { useEffect, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell, { AuthNotice } from '../../components/auth/AuthShell';
import { useSession } from '../../hooks/useSession';
import {
  AVATAR_TYPES,
  CAMPUSES,
  COUNTRY_CODES,
  FACULTIES,
  FACULTY_DEPARTMENTS,
  GENDER_OPTIONS,
  LEVELS,
  MAX_AVATAR_BYTES,
  MAX_BIO_LENGTH,
  MAX_HOBBIES,
  MAX_HOBBY_LENGTH,
  USERNAME_PATTERN,
  
} from '../../constants/academic';
import {
  buildWhatsappNumber,
  getMyProfile,
  isUsernameAvailable,
  normaliseUsername,
  saveProfileSetup,
  uploadAvatar,
  
} from '../../services/profiles';


type UsernameStatus = 'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'error';

const inputClass =
  'w-full rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-3 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-electric-blue focus:ring-2 focus:ring-electric-blue/20 focus:outline-none';
const labelClass = 'font-label text-label-md text-light-primary';
const errorClass = 'font-body text-body-sm text-light-error';

function usernameProblem(status: UsernameStatus): string | null {
  switch (status) {
    case 'available':
      return null;
    case 'idle':
      return 'Choose a username.';
    case 'checking':
      return 'Still checking that username. Please wait a moment.';
    case 'taken':
      return 'That username is already taken.';
    case 'invalid':
      return 'Use 3–20 lowercase letters, numbers or underscores.';
    case 'error':
      return 'We could not check that username. Try again.';
  }
}

const FIELD_ORDER: { key: string; id: string }[] = [
  { key: 'avatar', id: 'profile-photo' },
  { key: 'username', id: 'setup-username' },
  { key: 'faculty', id: 'setup-faculty' },
  { key: 'department', id: 'setup-department' },
  { key: 'level', id: 'setup-level' },
  { key: 'gender', id: 'setup-gender' },
  { key: 'campus', id: 'setup-campus' },
  { key: 'bio', id: 'setup-bio' },
  { key: 'whatsapp', id: 'setup-whatsapp' },
  { key: 'hobbies', id: 'setup-hobbies' },
];

const USERNAME_FEEDBACK: Record<UsernameStatus, { text: string; tone: string }> = {
  idle: { text: '', tone: '' },
  checking: { text: 'Checking availability…', tone: 'text-light-on-surface-variant' },
  available: { text: 'Username available', tone: 'text-success' },
  taken: { text: 'Username already taken', tone: 'text-light-error' },
  invalid: { text: 'Use 3–20 lowercase letters, numbers or underscores', tone: 'text-light-error' },
  error: { text: 'We could not check that username. Try again.', tone: 'text-light-error' },
};

export default function ProfileSetupPage() {
  const navigate = useNavigate();
  const { session, isLoading: isSessionLoading } = useSession();
  const userId = session?.user.id ?? null;

  const [isCheckingProfile, setIsCheckingProfile] = useState(true);
  const [isComplete, setIsComplete] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [username, setUsername] = useDraftState('profile-setup:username', '');
  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>('idle');
  const [faculty, setFaculty] = useDraftState('profile-setup:faculty', '');
  const [department, setDepartment] = useDraftState('profile-setup:department', '');
  const [level, setLevel] = useDraftState('profile-setup:level', '');
  const [gender, setGender] = useDraftState('profile-setup:gender', '');
  const [campus, setCampus] = useDraftState('profile-setup:campus', '');
  const [bio, setBio] = useDraftState('profile-setup:bio', '');
  const [countryCode, setCountryCode] = useDraftState<string>('profile-setup:countryCode', '+234');
  const [whatsapp, setWhatsapp] = useDraftState('profile-setup:whatsapp', '');
  const [hobbies, setHobbies] = useDraftState<string[]>('profile-setup:hobbies', []);
  const [hobbyInput, setHobbyInput] = useDraftState('profile-setup:hobbyInput', '');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Has this student already finished setup?
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    getMyProfile(userId)
      .then((profile) => {
        if (!cancelled) setIsComplete(Boolean(profile?.profile_completed_at));
      })
      .catch(() => {
        if (!cancelled) setLoadError('We could not load your profile. Please refresh the page.');
      })
      .finally(() => {
        if (!cancelled) setIsCheckingProfile(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Debounced username availability check
  useEffect(() => {
    const value = normaliseUsername(username);

    if (!value) {
      setUsernameStatus('idle');
      return;
    }
    if (!USERNAME_PATTERN.test(value)) {
      setUsernameStatus('invalid');
      return;
    }

    setUsernameStatus('checking');
    let cancelled = false;

    const timer = window.setTimeout(() => {
      isUsernameAvailable(value)
        .then((free) => {
          if (!cancelled) setUsernameStatus(free ? 'available' : 'taken');
        })
        .catch(() => {
          if (!cancelled) setUsernameStatus('error');
        });
    }, 400);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [username]);

  // Preview the chosen photo and release the object URL when it changes
  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview(null);
      return;
    }
    const url = URL.createObjectURL(avatarFile);
    setAvatarPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarFile]);

  function setFieldError(key: string, message?: string) {
    setErrors((prev) => {
      const next = { ...prev };
      if (message) next[key] = message;
      else delete next[key];
      return next;
    });
  }

  function handleAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!(AVATAR_TYPES as readonly string[]).includes(file.type)) {
      setFieldError('avatar', 'Use a JPG, PNG or WebP image.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setFieldError('avatar', 'Photo must be 5 MB or smaller.');
      return;
    }

    setFieldError('avatar');
    setAvatarFile(file);
  }

  function handleFacultyChange(value: string) {
    setFaculty(value);
    setDepartment('');
    setFieldError('faculty');
  }

  function addHobby() {
    const value = hobbyInput.trim().replace(/\s+/g, ' ');
    if (!value) return;

    if (hobbies.length >= MAX_HOBBIES) {
      setFieldError('hobbies', `You can add up to ${MAX_HOBBIES} hobbies.`);
      return;
    }
    if (value.length > MAX_HOBBY_LENGTH) {
      setFieldError('hobbies', `Keep each hobby under ${MAX_HOBBY_LENGTH} characters.`);
      return;
    }
    if (hobbies.some((hobby) => hobby.toLowerCase() === value.toLowerCase())) {
      setHobbyInput('');
      return;
    }

    setHobbies([...hobbies, value]);
    setHobbyInput('');
    setFieldError('hobbies');
  }

  function handleHobbyKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault();
      addHobby();
    }
  }

  function validate(): Record<string, string> {
    const next: Record<string, string> = {};

    const problem = usernameProblem(usernameStatus);
    if (problem) next.username = problem;
    if (!faculty) next.faculty = 'Please select your faculty.';
    if (!department) next.department = 'Please select your department.';
    if (!level) next.level = 'Please select your academic level.';
    if (!gender) next.gender = 'Please select your gender.';
    if (!campus) next.campus = 'Please select your campus.';
    if (!bio.trim()) next.bio = 'Please write a short bio.';
    if (!buildWhatsappNumber(countryCode, whatsapp)) {
      next.whatsapp = 'Enter a valid WhatsApp number, e.g. 8012345678.';
    }
    if (!avatarFile) next.avatar = 'Please upload a profile photo.';

    return next;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    const validation = validate();
    setErrors(validation);

    const firstMissing = FIELD_ORDER.find((field) => validation[field.key]);
    if (firstMissing) {
      const missingCount = FIELD_ORDER.filter((field) => validation[field.key]).length;
      setSubmitError(`Please complete ${missingCount} ${missingCount === 1 ? 'section' : 'sections'} marked in red below.`);
      const target = document.getElementById(firstMissing.id);
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      (target?.querySelector<HTMLElement>('input, select, textarea, button'))?.focus();
      return;
    }

    const whatsappNumber = buildWhatsappNumber(countryCode, whatsapp);
    if (Object.keys(validation).length > 0 || !avatarFile || !whatsappNumber) return;

    setIsSubmitting(true);
    try {
      const avatarUrl = await uploadAvatar(avatarFile);

      await saveProfileSetup({
        username: normaliseUsername(username),
        faculty,
        department,
        level,
        gender,
        campus,
        bio: bio.trim(),
        hobbies,
        avatarUrl,
        whatsappNumber,
      });

      clearDrafts("profile-setup");
      setIsComplete(true);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  const headerRight = (
    <span className="font-label text-label-md text-sky-bright">Step 2 of 2</span>
  );

  if (isSessionLoading || (userId !== null && isCheckingProfile)) {
    return (
      <AuthShell headerRight={headerRight}>
        <p role="status" className="font-body text-body-md text-light-on-surface-variant text-center">
          Loading your profile…
        </p>
      </AuthShell>
    );
  }

  if (!session) {
    return (
      <AuthShell headerRight={headerRight}>
        <AuthNotice
          icon="lock"
          title="Create an account first"
          description="You need an account before you can set up your profile."
        >
          <button
            type="button"
            onClick={() => navigate('/sign-up')}
            className="w-full rounded-full bg-electric-blue text-light-on-primary py-3.5 font-label text-label-lg hover:bg-electric-blue-hover"
          >
            Create account
          </button>
        </AuthNotice>
      </AuthShell>
    );
  }

  if (isComplete) {
    return (
      <AuthShell headerRight={headerRight}>
        <AuthNotice
          icon="check_circle"
          title="Profile Completed!"
          description="Your FUSTECHHub student profile is live. You can now discover coursemates and explore campus resources."
        >
          <Link
            to="/students"
            className="w-full inline-flex items-center justify-center rounded-full bg-electric-blue text-light-on-primary py-3.5 font-label text-label-lg hover:bg-electric-blue-hover"
          >
            Explore Find Students
          </Link>
        </AuthNotice>
      </AuthShell>
    );
  }

  const departments = faculty ? FACULTY_DEPARTMENTS[faculty] ?? [] : [];
  const atHobbyLimit = hobbies.length >= MAX_HOBBIES;

  return (
    <AuthShell headerRight={headerRight}>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="font-label text-label-md text-electric-blue">Profile Setup</span>
          <span className="font-label text-label-md text-light-on-surface-variant">Almost done</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-light-surface-container overflow-hidden">
          <div className="h-full w-4/5 rounded-full bg-electric-blue" />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <h1 className="font-headline text-headline-lg-mobile text-light-primary text-balance">
          Let&apos;s set up your profile
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
          Tell us a little about yourself so other students can find you and connect with you on FUSTECHHub.
        </p>
      </div>

      {loadError && <p role="alert" className={errorClass}>{loadError}</p>}

      <form onSubmit={handleSubmit} className="flex flex-col gap-6" noValidate>
        {/* Profile photo (required) */}
        <section id="profile-photo" className="flex items-center gap-4">
          <div className="w-20 h-20 rounded-full bg-light-surface-container border border-light-outline-variant flex items-center justify-center overflow-hidden shrink-0">
            {avatarPreview ? (
              <img loading="lazy" decoding="async" src={avatarPreview} alt="Profile preview" className="w-full h-full object-cover" />
            ) : (
              <span className="material-symbols-outlined text-[34px] text-light-on-surface-variant" aria-hidden="true">
                person
              </span>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-title text-title-md text-light-primary">
              Profile photo <span className="text-light-error">*</span>
            </span>
            <label
              htmlFor="avatar-input"
              className="cursor-pointer inline-flex w-fit items-center gap-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-1.5 font-label text-label-md text-light-primary hover:bg-light-surface-container-low"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">photo_camera</span>
              {avatarFile ? 'Change photo' : 'Upload photo'}
            </label>
            <input
              id="avatar-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarChange}
              className="sr-only"
            />
            {errors.avatar && <p className={errorClass}>{errors.avatar}</p>}
          </div>
        </section>

        {/* Personal and student information */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="setup-username" className={labelClass}>
              Username <span className="text-light-error">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-body text-body-md text-light-on-surface-variant select-none">
                @
              </span>
              <input
                id="setup-username"
                type="text"
                autoComplete="username"
                placeholder="davidemmanuel"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className={`${inputClass} pl-8`}
              />
            </div>
            {USERNAME_FEEDBACK[usernameStatus].text && (
              <p className={`font-body text-body-sm flex items-center gap-1 ${USERNAME_FEEDBACK[usernameStatus].tone}`}>
                {USERNAME_FEEDBACK[usernameStatus].text}
              </p>
            )}
            {errors.username && <p className={errorClass}>{errors.username}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="setup-faculty" className={labelClass}>
              Faculty <span className="text-light-error">*</span>
            </label>
            <select
              id="setup-faculty"
              value={faculty}
              onChange={(e) => handleFacultyChange(e.target.value)}
              className={inputClass}
            >
              <option value="">Select your faculty</option>
              {FACULTIES.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
            {errors.faculty && <p className={errorClass}>{errors.faculty}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="setup-department" className={labelClass}>
              Department <span className="text-light-error">*</span>
            </label>
            <select
              id="setup-department"
              value={department}
              disabled={!faculty}
              onChange={(e) => {
                setDepartment(e.target.value);
                setFieldError('department');
              }}
              className={`${inputClass} disabled:bg-light-surface-container-low disabled:text-light-on-surface-variant disabled:cursor-not-allowed`}
            >
              <option value="">{faculty ? 'Select your department' : 'Select a faculty first'}</option>
              {departments.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
            {errors.department && <p className={errorClass}>{errors.department}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="setup-level" className={labelClass}>
              Level <span className="text-light-error">*</span>
            </label>
            <select
              id="setup-level"
              value={level}
              onChange={(e) => {
                setLevel(e.target.value);
                setFieldError('level');
              }}
              className={inputClass}
            >
              <option value="">Select your academic level</option>
              {LEVELS.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
            {errors.level && <p className={errorClass}>{errors.level}</p>}
          </div>


          <div id="setup-gender" className="flex flex-col gap-1.5">
            <span className={labelClass}>
              Gender <span className="text-light-error">*</span>
            </span>
            <div className="grid grid-cols-2 gap-2">
              {GENDER_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={gender === option}
                  onClick={() => {
                    setGender(option);
                    setFieldError('gender');
                  }}
                  className={`rounded-xl border px-3.5 py-3 font-label text-label-lg transition-colors duration-state-change ${
                    gender === option
                      ? 'border-electric-blue bg-sky-tint text-electric-blue'
                      : 'border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
            {errors.gender && <p className={errorClass}>{errors.gender}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="setup-campus" className={labelClass}>
              Campus <span className="text-light-error">*</span>
            </label>
            <select
              id="setup-campus"
              value={campus}
              onChange={(e) => {
                setCampus(e.target.value);
                setFieldError('campus');
              }}
              className={inputClass}
            >
              <option value="">Select your campus</option>
              {CAMPUSES.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
            <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
              FUSTECH Epe is using these campuses for now. Other students will see which one you attend.
            </p>
            {errors.campus && <p className={errorClass}>{errors.campus}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="setup-bio" className={labelClass}>
                Bio <span className="text-light-error">*</span>
              </label>
              <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                {bio.length} / {MAX_BIO_LENGTH}
              </span>
            </div>
            <textarea
              id="setup-bio"
              rows={3}
              maxLength={MAX_BIO_LENGTH}
              placeholder="Tell other students a little about yourself…"
              value={bio}
              onChange={(e) => {
                setBio(e.target.value);
                if (e.target.value.trim()) setFieldError('bio');
              }}
              className={`${inputClass} resize-none`}
            />
            {errors.bio && <p className={errorClass}>{errors.bio}</p>}
          </div>

                      <div className="flex items-stretch gap-2">
              <div className="w-28 shrink-0">
                <select
                  aria-label="Country code"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className={`${inputClass} w-full`}
                >
                  {COUNTRY_CODES.map((code) => (
                    <option key={code} value={code}>{code}</option>
                  ))}
                </select>
              </div>
              <input
                id="setup-whatsapp"
                type="tel"
                inputMode="numeric"
                placeholder="801 234 5678"
                value={whatsapp}
                onChange={(e) => {
                  setWhatsapp(e.target.value);
                  setFieldError('whatsapp');
                }}
                className={`${inputClass} flex-1 min-w-0`}
              />
            </div>
        </section>

        {/* Hobbies (optional, free text, max 5) */}
        <section id="setup-hobbies" className="flex flex-col gap-3 pt-2 border-t border-light-outline-variant/60">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-headline text-headline-sm text-light-primary">Your hobbies &amp; interests</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
              Add things you enjoy. This helps you discover students with similar interests.
            </p>
          </div>

          {hobbies.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {hobbies.map((hobby) => (
                <span
                  key={hobby}
                  className="inline-flex items-center gap-1.5 rounded-full bg-sky-tint text-light-secondary px-3 py-1.5 font-label text-label-md"
                >
                  {hobby}
                  <button
                    type="button"
                    aria-label={`Remove ${hobby}`}
                    onClick={() => setHobbies(hobbies.filter((item) => item !== hobby))}
                    className="hover:text-light-primary"
                  >
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">close</span>
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Add a hobby or interest…"
              value={hobbyInput}
              disabled={atHobbyLimit}
              onChange={(e) => setHobbyInput(e.target.value)}
              onKeyDown={handleHobbyKey}
              className={`${inputClass} flex-1 min-w-0 disabled:opacity-60`}
            />
            <button
              type="button"
              aria-label="Add hobby"
              onClick={addHobby}
              disabled={atHobbyLimit}
              className="w-11 h-11 rounded-xl bg-sky-tint text-electric-blue flex items-center justify-center shrink-0 transition-colors duration-state-change hover:bg-light-secondary-container disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">add</span>
            </button>
          </div>

          {atHobbyLimit && (
            <p className="font-body text-body-sm text-warning">
              Maximum of {MAX_HOBBIES} hobbies added. Remove one to add another.
            </p>
          )}
          {errors.hobbies && <p className={errorClass}>{errors.hobbies}</p>}
        </section>

        <div className="flex flex-col gap-2.5 pt-2">
          {submitError && <p role="alert" className={errorClass}>{submitError}</p>}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-full bg-electric-blue text-light-on-primary py-3.5 font-label text-label-lg transition-colors duration-state-change hover:bg-electric-blue-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue disabled:opacity-60"
          >
            {isSubmitting ? 'Saving your profile…' : 'Complete My Profile'}
          </button>
          <p className="font-body text-body-sm text-light-on-surface-variant text-center text-pretty">
            You&apos;re almost there. Complete your profile to start exploring FUSTECHHub.
          </p>
        </div>
      </form>
    </AuthShell>
  );
}