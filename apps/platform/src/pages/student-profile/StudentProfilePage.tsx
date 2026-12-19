// apps/platform/src/pages/student-profile/StudentProfilePage.tsx (new)
import { ShareButton } from '../../components/ShareButton';
import { CampusBadge } from '../../components/CampusBadge';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSession } from '../../hooks/useSession';
import { fetchPublicProfile } from '../../services/publicProfile';
import { blockStudent, getWhatsappLink, type StudentPreview } from '../../services/studentDirectory';

const ANONYMOUS_BIO = 'This student has enabled Anonymous Mode. Identifying profile information is hidden.';

type LoadStatus = 'loading' | 'ready' | 'missing' | 'error';

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export default function StudentProfilePage() {
  const { studentId = '' } = useParams();
  const navigate = useNavigate();
  const { session } = useSession();

  const [student, setStudent] = useState<StudentPreview | null>(null);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [isBlocking, setIsBlocking] = useState(false);
  const [isOpeningWhatsapp, setIsOpeningWhatsapp] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setStatus('loading');
    setLoadError(null);

    try {
      const result = await fetchPublicProfile(studentId);
      if (!result) {
        setStudent(null);
        setStatus('missing');
        return;
      }
      setStudent(result);
      setStatus('ready');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'We could not load this profile.');
      setStatus('error');
    }
  }, [studentId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function openWhatsapp() {
    if (!student) return;
    setActionError(null);
    setIsOpeningWhatsapp(true);

    // Open the window first, so the browser does not treat it as a blocked pop-up.
    const popup = window.open('', '_blank');

    try {
      const link = await getWhatsappLink(student.id);
      if (popup) {
        popup.location.href = link;
      } else {
        window.location.href = link;
      }
    } catch (err) {
      popup?.close();
      setActionError(err instanceof Error ? err.message : 'We could not open WhatsApp.');
    } finally {
      setIsOpeningWhatsapp(false);
    }
  }

  async function confirmBlock() {
    if (!student) return;
    setIsBlocking(true);
    setActionError(null);

    try {
      await blockStudent(student.id);
      navigate('/students', { replace: true });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'We could not block this student.');
      setBlockOpen(false);
    } finally {
      setIsBlocking(false);
    }
  }

  if (status === 'loading') {
    return <p className="py-10 text-center font-body text-body-md text-light-on-surface-variant">Loading profile…</p>;
  }

  if (status === 'error') {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-6 text-center">
        <h1 className="font-headline text-headline-sm text-light-primary">Could not load this profile</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">{loadError}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-full bg-electric-blue px-5 py-2.5 font-label text-label-lg text-light-on-primary hover:bg-electric-blue-hover"
        >
          Try again
        </button>
      </div>
    );
  }

  if (status === 'missing' || !student) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-6 text-center">
        <span className="material-symbols-outlined text-[28px] text-light-outline" aria-hidden="true">person_off</span>
        <h1 className="font-headline text-headline-sm text-light-primary">Profile not available</h1>
        <p className="font-body text-body-md text-pretty text-light-on-surface-variant">
          This profile cannot be shown. It may not be set up yet, or it may no longer be available to you.
        </p>
        <Link to="/students" className="font-label text-label-lg text-electric-blue hover:text-electric-blue-hover">
          Back to Find Students
        </Link>
      </div>
    );
  }

  const isOwn = session?.user.id === student.id;

  const metaItems = [
    { label: 'Faculty', value: student.faculty },
    ...(student.isAnonymous ? [] : [{ label: 'Department', value: student.department }]),
    { label: 'Academic Level', value: student.level },
    ...(student.isAnonymous ? [] : [{ label: 'Gender', value: student.gender }]),
  ].filter((item) => Boolean(item.value));

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5 pb-6">
      {/* Back link */}
      <Link
        to="/students"
        className="inline-flex w-fit items-center gap-1 font-label text-label-md text-light-secondary hover:text-electric-blue"
      >
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_back</span>
        <span>Find Students</span>
      </Link>

      {/* Header card */}
      <section className="flex flex-col overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest">
        <div className="relative flex h-20 items-start justify-end bg-hero-top px-4 pt-3">
          {!isOwn && (
            <div className="relative">
              <button
                type="button"
                aria-label="Profile options"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-glass-border/60 bg-glass-surface/75 text-light-on-primary hover:bg-glass-surface"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">more_vert</span>
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-10 z-20 w-40 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest py-1 shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setBlockOpen(true);
                    }}
                    className="flex w-full items-center gap-2 px-3.5 py-2 text-left font-label text-label-md text-light-error hover:bg-light-error-container/40"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">block</span>
                    <span>Block User</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="relative z-10 -mt-11 flex flex-col items-center gap-3 px-5 pb-5 text-center">
          <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-light-surface-container-lowest bg-light-surface-container-low shadow-sm">
            {student.avatarUrl ? (
              <img loading="lazy" decoding="async" src={student.avatarUrl} alt={student.name} className="h-full w-full object-cover" />
            ) : student.isAnonymous ? (
              <span className="material-symbols-outlined text-[42px] text-light-outline" aria-hidden="true">person</span>
            ) : (
              <span className="font-headline text-headline-sm text-electric-blue" aria-hidden="true">
                {initialsOf(student.name)}
              </span>
            )}
          </div>

          <ShareButton
            url={`${window.location.origin}/share/student/${studentId}`}
            title={`${student.name} on FUSTECHHub`}
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-primary"
          />
          <div className="flex flex-col items-center gap-0.5">
            <h1 className="font-headline text-headline-md text-light-primary">{student.name}</h1>
            {student.username && (
              <span className="font-body text-body-md text-light-secondary">@{student.username}</span>
            )}
            {!student.isAnonymous && <CampusBadge campus={student.campus} className="mt-1" />}
          </div>

          {metaItems.length > 0 && (
            <div className="grid w-full grid-cols-2 gap-2.5 border-t border-light-outline-variant/60 pt-2 text-left">
              {metaItems.map((item) => (
                <div key={item.label} className="flex flex-col gap-0.5 rounded-xl bg-light-surface-container-low px-3 py-2">
                  <span className="font-label text-label-sm text-light-on-surface-variant">{item.label}</span>
                  <span className="font-label text-label-md text-light-primary">{item.value}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* About */}
      <section aria-labelledby="about-heading" className="flex flex-col gap-2 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-5">
        <h2 id="about-heading" className="font-headline text-title-md text-light-primary">About</h2>
        <p className="font-body text-body-md text-pretty text-light-on-surface-variant">
          {student.isAnonymous ? ANONYMOUS_BIO : student.bio || 'No bio yet.'}
        </p>
      </section>

      {/* Hobbies (normal profiles only) */}
      {!student.isAnonymous && student.hobbies.length > 0 && (
        <section aria-labelledby="hobbies-heading" className="flex flex-col gap-3 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-5">
          <h2 id="hobbies-heading" className="font-headline text-title-md text-light-primary">Hobbies &amp; Interests</h2>
          <div className="flex flex-wrap gap-2">
            {student.hobbies.map((hobby) => (
              <span key={hobby} className="rounded-full bg-sky-tint px-3 py-1 font-label text-label-md text-light-secondary">
                {hobby}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* WhatsApp contact: only when the owner has enabled it and the viewer is not the owner */}
      {!isOwn && student.whatsappAvailable && (
        <section className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => void openWhatsapp()}
            disabled={isOpeningWhatsapp}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-electric-blue px-5 py-3.5 font-label text-label-lg text-light-on-primary shadow-sm transition-colors duration-state-change hover:bg-electric-blue-hover disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">chat</span>
            <span>{isOpeningWhatsapp ? 'Opening WhatsApp…' : 'Chat on WhatsApp'}</span>
          </button>
        </section>
      )}

      {actionError && <p role="alert" className="font-body text-body-sm text-light-error">{actionError}</p>}

      {/* Block confirmation */}
      {blockOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="block-modal-title" className="fixed inset-0 z-50 flex items-center justify-center bg-hero-top/70 px-5">
          <div className="flex w-full max-w-sm flex-col gap-4 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-5 shadow-2xl">
            <div className="flex flex-col gap-1.5">
              <h3 id="block-modal-title" className="font-headline text-headline-sm text-light-primary">Block user?</h3>
              <p className="font-body text-body-md text-pretty text-light-on-surface-variant">
                They will no longer be able to interact with you. You can unblock them anytime in General Settings.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setBlockOpen(false)}
                disabled={isBlocking}
                className="rounded-xl bg-light-surface-container-low px-4 py-2 font-label text-label-lg text-light-on-surface"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmBlock()}
                disabled={isBlocking}
                className="rounded-xl bg-light-error px-4 py-2 font-label text-label-lg text-light-on-error disabled:opacity-60"
              >
                {isBlocking ? 'Blocking…' : 'Block User'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}