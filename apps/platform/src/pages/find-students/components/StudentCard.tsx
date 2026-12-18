// apps/platform/src/pages/find-students/components/StudentCard.tsx (replace)
import { useEffect, useState } from 'react';
import { CampusBadge } from '../../../components/CampusBadge';
import type { StudentPreview } from '../../../services/studentDirectory';

interface StudentAvatarProps {
  name: string;
  src: string | null;
  anonymous: boolean;
  size?: 'sm' | 'lg';
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export function StudentAvatar({ name, src, anonymous, size = 'sm' }: StudentAvatarProps) {
  const [failed, setFailed] = useState(false);
  const dimension = size === 'lg' ? 'h-20 w-20' : 'h-12 w-12';

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (anonymous) {
    return (
      <div
        className={`${dimension} flex shrink-0 items-center justify-center rounded-full border border-light-outline-variant/60 bg-light-surface-container`}
      >
        <span className="material-symbols-outlined text-[22px] text-light-on-surface-variant" aria-hidden="true">
          person
        </span>
      </div>
    );
  }

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className={`${dimension} shrink-0 rounded-full border border-light-outline-variant/60 bg-light-surface-container object-cover`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${dimension} flex shrink-0 items-center justify-center rounded-full bg-sky-tint font-label text-label-lg text-electric-blue`}
    >
      {initialsOf(name)}
    </div>
  );
}

interface StudentCardProps {
  student: StudentPreview;
  onOpen: (student: StudentPreview) => void;
}

export function StudentCard({ student, onOpen }: StudentCardProps) {
  const meta = student.isAnonymous
    ? student.faculty
    : [student.username ? `@${student.username}` : null, student.department].filter(Boolean).join(' · ');

  return (
    <button
      type="button"
      onClick={() => onOpen(student)}
      className="flex w-full items-start gap-3.5 px-4 py-4 text-left transition-colors duration-state-change hover:bg-light-surface-container-low focus-visible:bg-sky-tint/40 focus-visible:outline-none"
    >
      <StudentAvatar name={student.name} src={student.avatarUrl} anonymous={student.isAnonymous} />

      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="truncate font-title text-title-md text-light-primary">{student.name}</h3>
          <span className="material-symbols-outlined shrink-0 text-[18px] text-light-outline" aria-hidden="true">
            chevron_right
          </span>
        </div>

        {meta && <p className="truncate font-body text-body-sm text-light-on-surface-variant">{meta}</p>}
        {(student.level || student.campus) && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
            {student.level && <span className="font-label text-label-md text-light-secondary">{student.level}</span>}
            {!student.isAnonymous && student.gender && (
              <span className="font-label text-label-md text-light-on-surface-variant">{student.gender}</span>
            )}
            {!student.isAnonymous && <CampusBadge campus={student.campus} />}
          </div>
        )}

        {!student.isAnonymous && student.bio && (
          <p className="line-clamp-2 pt-0.5 font-body text-body-sm text-light-on-surface-variant">{student.bio}</p>
        )}

        {!student.isAnonymous && student.hobbies.length > 0 && (
          <p className="pt-0.5 font-label text-label-md text-light-primary">{student.hobbies.slice(0, 2).join(' · ')}</p>
        )}
      </div>
    </button>
  );
}