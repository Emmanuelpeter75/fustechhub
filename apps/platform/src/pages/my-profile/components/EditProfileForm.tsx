// apps/platform/src/pages/my-profile/components/EditProfileForm.tsx (new)
import { useEffect, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react';
import {
  AVATAR_TYPES,
  CAMPUSES,
  COUNTRY_CODES,
  FACULTIES,
  FACULTY_DEPARTMENTS,
  LEVELS,
  MAX_AVATAR_BYTES,
  MAX_BIO_LENGTH,
  MAX_HOBBIES,
  MAX_HOBBY_LENGTH,
  USERNAME_PATTERN,
} from '../../../constants/academic';
import { resizeAvatar } from '../../../lib/resizeImage';
import { getCurrentUserId, updateProfileDetails } from '../../../services/account';
import {
  buildWhatsappNumber,
  isUsernameAvailable,
  normaliseUsername,
  uploadAvatar,
  type ProfileRow,
} from '../../../services/profiles';

const inputClass =
  'w-full rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-3 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-electric-blue focus:ring-2 focus:ring-electric-blue/20 focus:outline-none';
const labelClass = 'font-label text-label-md text-light-primary';

function splitWhatsapp(e164: string): { countryCode: string; localNumber: string } {
  const countryCode = COUNTRY_CODES.find((code) => e164.startsWith(code)) ?? COUNTRY_CODES[0];
  return {
    countryCode,
    localNumber: e164.startsWith(countryCode) ? e164.slice(countryCode.length) : '',
  };
}

interface EditProfileFormProps {
  profile: ProfileRow;
  avatarUrl: string | null;
  whatsappNumber: string;
  onCancel: () => void;
  onSaved: () => void;
}

export function EditProfileForm({ profile, avatarUrl, whatsappNumber, onCancel, onSaved }: EditProfileFormProps) {
  const initialWhatsapp = splitWhatsapp(whatsappNumber);

  const [fullName, setFullName] = useState(profile.full_name);
  const [username, setUsername] = useState(profile.username ?? '');
  const [faculty, setFaculty] = useState(profile.faculty ?? FACULTIES[0]);
  const [department, setDepartment] = useState(profile.department ?? '');
  const [level, setLevel] = useState(profile.level ?? LEVELS[0]);
  // Empty for older profiles that have not chosen a campus yet. It must be chosen before saving.
  const [campus, setCampus] = useState(profile.campus ?? '');
  const [bio, setBio] = useState(profile.bio ?? '');
  const [countryCode, setCountryCode] = useState(initialWhatsapp.countryCode);
  const [localNumber, setLocalNumber] = useState(initialWhatsapp.localNumber);
  const [hobbies, setHobbies] = useState<string[]>(profile.hobbies ?? []);
  const [hobbyInput, setHobbyInput] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const departments = FACULTY_DEPARTMENTS[faculty] ?? [];
  const hobbyLimitReached = hobbies.length >= MAX_HOBBIES;

  useEffect(() => {
    if (!photoFile) return;

    const url = URL.createObjectURL(photoFile);
    setPhotoPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [photoFile]);

  function handleFacultyChange(next: string) {
    setFaculty(next);
    setDepartment(FACULTY_DEPARTMENTS[next]?.[0] ?? '');
  }

  function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file) return;

    if (!(AVATAR_TYPES as readonly string[]).includes(file.type)) {
      setError('Choose a JPG, PNG or WebP photo.');
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setError('Choose a photo under 5 MB.');
      return;
    }

    setError(null);
    setPhotoFile(file);
  }

  function addHobby() {
    const value = hobbyInput.trim();
    if (!value) return;

    if (hobbyLimitReached) {
      setError(`You can add up to ${MAX_HOBBIES} hobbies.`);
      return;
    }

    if (value.length > MAX_HOBBY_LENGTH) {
      setError(`Keep each hobby under ${MAX_HOBBY_LENGTH} characters.`);
      return;
    }

    if (hobbies.some((hobby) => hobby.toLowerCase() === value.toLowerCase())) {
      setHobbyInput('');
      return;
    }

    setError(null);
    setHobbies([...hobbies, value]);
    setHobbyInput('');
  }

  function handleHobbyKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault();
      addHobby();
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const cleanName = fullName.trim();
    const cleanUsername = normaliseUsername(username);
    const cleanBio = bio.trim();
    const whatsapp = buildWhatsappNumber(countryCode, localNumber);

    if (!cleanName) {
      setError('Enter your display name.');
      return;
    }

    if (!USERNAME_PATTERN.test(cleanUsername)) {
      setError('Use 3–20 lowercase letters, numbers or underscores for your username.');
      return;
    }

    if (!department) {
      setError('Choose your department.');
      return;
    }

    if (!campus) {
      setError('Choose your campus.');
      return;
    }

    if (!cleanBio) {
      setError('Write a short bio.');
      return;
    }

    if (!whatsapp) {
      setError('Enter a valid WhatsApp number.');
      return;
    }

    setIsSaving(true);

    try {
      const userId = await getCurrentUserId();

      if (cleanUsername !== profile.username) {
        const available = await isUsernameAvailable(cleanUsername);
        if (!available) {
          throw new Error('That username is already taken. Please choose another.');
        }
      }

      let avatarKey: string | undefined;
      if (photoFile) {
        const resized = await resizeAvatar(photoFile);
        avatarKey = await uploadAvatar(resized);
      }

      await updateProfileDetails(userId, {
        fullName: cleanName,
        username: cleanUsername,
        faculty,
        department,
        level,
        campus,
        bio: cleanBio,
        hobbies,
        whatsappNumber: whatsapp,
        avatarKey,
      });

      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We could not save your changes. Please try again.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
      {/* Profile photo */}
      <div className="flex items-center gap-4">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-light-outline-variant bg-light-surface-container">
          {photoPreview || avatarUrl ? (
            <img loading="lazy" decoding="async" src={photoPreview ?? avatarUrl ?? ''} alt="Profile photo" className="h-full w-full object-cover" />
          ) : (
            <span className="material-symbols-outlined text-[28px] text-light-on-surface-variant" aria-hidden="true">
              person
            </span>
          )}
        </div>
        <label
          htmlFor="edit-avatar-input"
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2 font-label text-label-md text-light-primary hover:bg-light-surface-container-low"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">photo_camera</span>
          <span>Change photo</span>
        </label>
        <input
          id="edit-avatar-input"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handlePhotoChange}
          className="hidden"
        />
      </div>

      {/* Display name */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="edit-name" className={labelClass}>Display name <span className="text-light-error">*</span></label>
        <input id="edit-name" type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} />
      </div>

      {/* Username */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="edit-username" className={labelClass}>Username <span className="text-light-error">*</span></label>
        <div className="relative">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-body text-body-md text-light-on-surface-variant">@</span>
          <input
            id="edit-username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className={`${inputClass} pl-8`}
          />
        </div>
      </div>

      {/* Faculty */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="edit-faculty" className={labelClass}>Faculty <span className="text-light-error">*</span></label>
        <select id="edit-faculty" value={faculty} onChange={(e) => handleFacultyChange(e.target.value)} className={inputClass}>
          {FACULTIES.map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>
      </div>

      {/* Department */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="edit-department" className={labelClass}>Department <span className="text-light-error">*</span></label>
        <select id="edit-department" value={department} onChange={(e) => setDepartment(e.target.value)} className={inputClass}>
          {departments.map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>
      </div>

      {/* Level */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="edit-level" className={labelClass}>Academic level <span className="text-light-error">*</span></label>
        <select id="edit-level" value={level} onChange={(e) => setLevel(e.target.value)} className={inputClass}>
          {LEVELS.map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>
      </div>

      {/* Campus */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="edit-campus" className={labelClass}>Campus <span className="text-light-error">*</span></label>
        <select id="edit-campus" value={campus} onChange={(e) => setCampus(e.target.value)} className={inputClass}>
          <option value="">Select your campus</option>
          {CAMPUSES.map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>
      </div>

      {/* Bio */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="edit-bio" className={labelClass}>Bio <span className="text-light-error">*</span></label>
          <span className="font-label text-label-md tabular-nums text-light-on-surface-variant">
            {bio.length} / {MAX_BIO_LENGTH}
          </span>
        </div>
        <textarea
          id="edit-bio"
          rows={3}
          maxLength={MAX_BIO_LENGTH}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          className={`${inputClass} resize-none`}
        />
      </div>

      {/* WhatsApp */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="edit-whatsapp" className={labelClass}>WhatsApp number <span className="text-light-error">*</span></label>
        <div className="flex items-stretch gap-2">
          <div className="w-28 shrink-0">
            <select
              aria-label="Country code"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              className={inputClass}
            >
              {COUNTRY_CODES.map((code) => (
                <option key={code} value={code}>{code}</option>
              ))}
            </select>
          </div>
          <input
            id="edit-whatsapp"
            type="tel"
            value={localNumber}
            onChange={(e) => setLocalNumber(e.target.value)}
            className={`${inputClass} min-w-0 flex-1`}
          />
        </div>
        <p className="font-body text-body-sm text-light-on-surface-variant">Never displayed publicly on your profile.</p>
      </div>

      {/* Hobbies */}
      <div className="flex flex-col gap-2.5">
        <label htmlFor="edit-hobby-input" className={labelClass}>Hobbies &amp; interests (optional, max {MAX_HOBBIES})</label>
        <div className="flex flex-wrap gap-2">
          {hobbies.map((hobby) => (
            <span key={hobby} className="inline-flex items-center gap-1.5 rounded-full bg-sky-tint px-3 py-1 font-label text-label-md text-light-secondary">
              <span>{hobby}</span>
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
        <div className="flex items-center gap-2">
          <input
            id="edit-hobby-input"
            type="text"
            value={hobbyInput}
            disabled={hobbyLimitReached}
            onChange={(e) => setHobbyInput(e.target.value)}
            onKeyDown={handleHobbyKey}
            placeholder="Add a hobby or interest..."
            className={`${inputClass} min-w-0 flex-1 py-2.5`}
          />
          <button
            type="button"
            aria-label="Add hobby"
            onClick={addHobby}
            disabled={hobbyLimitReached}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-tint text-electric-blue disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">add</span>
          </button>
        </div>
        {hobbyLimitReached && (
          <p className="font-body text-body-sm text-warning">Maximum of {MAX_HOBBIES} hobbies reached.</p>
        )}
      </div>

      {error && <p role="alert" className="font-body text-body-sm text-light-error">{error}</p>}

      <button
        type="submit"
        disabled={isSaving}
        className="w-full rounded-full bg-electric-blue py-3.5 font-label text-label-lg text-light-on-primary hover:bg-electric-blue-hover disabled:opacity-60"
      >
        {isSaving ? 'Saving…' : 'Save Changes'}
      </button>

      <button
        type="button"
        onClick={onCancel}
        disabled={isSaving}
        className="w-full rounded-full border border-light-outline-variant bg-light-surface-container-lowest py-3 font-label text-label-lg text-light-primary hover:bg-light-surface-container-low disabled:opacity-60"
      >
        Cancel
      </button>
    </form>
  );
}