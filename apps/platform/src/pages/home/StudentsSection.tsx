import { Link } from 'react-router-dom';
import type { StudentSummary } from '@fustechhub/shared';
import { Icon, StateMessage } from '@fustechhub/ui';
import { CampusBadge } from '../../components/CampusBadge';
import { useAsyncData } from '../../hooks/useAsyncData';
import { fetchFeaturedStudents } from '../../services/students';
import { CarouselSkeleton } from './CarouselSkeleton';

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

function StudentCard({ student }: { student: StudentSummary }) {
  const details = [student.level, student.department].filter(Boolean).join(' · ');

  return (
    <Link
      to={`/students/${student.id}`}
      aria-label={`View ${student.fullName}'s profile`}
      className="flex h-44 w-64 shrink-0 snap-start flex-col gap-3 overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-4 transition-colors duration-state-change hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue"
    >
      <div className="flex items-center gap-3">
        {student.avatarUrl ? (
          <img loading="lazy" decoding="async"
            src={student.avatarUrl}
            alt={student.fullName}
            className="h-12 w-12 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sky-tint font-headline text-title-md text-light-secondary"
          >
            {getInitials(student.fullName)}
          </span>
        )}
        <div className="min-w-0">
          <h3 className="truncate font-title text-title-md leading-tight text-light-primary">
            {student.fullName}
          </h3>
          {details ? <p className="line-clamp-2 font-label text-label-md text-electric-blue">{details}</p> : null}
        </div>
      </div>
      {(student.gender || student.campus) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {student.gender && <span className="font-label text-label-md text-light-on-surface-variant">{student.gender}</span>}
          <CampusBadge campus={student.campus} />
        </div>
      )}
      {student.bio ? (
        <p className="line-clamp-3 font-body text-body-sm text-light-on-surface-variant">{student.bio}</p>
      ) : null}
    </Link>
  );
}

export function StudentsSection() {
  const { data, error, isLoading, reload } = useAsyncData(fetchFeaturedStudents);
  const students = data ?? [];

  return (
    <section id="explore" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="font-headline text-headline-lg-mobile text-light-primary">
          Find Coursemates &amp; Friends
        </h2>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Meet pioneer classmates in your faculty and department before arriving on campus.
        </p>
      </div>

      {isLoading ? (
        <CarouselSkeleton cardClassName="h-44 w-64" />
      ) : error ? (
        <StateMessage
          icon="cloud_off"
          title="We couldn't load students"
          description="Check your connection and try again."
          actionLabel="Try again"
          onAction={reload}
        />
      ) : students.length === 0 ? (
        <StateMessage
          icon="group"
          title="No students have joined yet"
          description="Student profiles appear here once students make their profiles discoverable."
        />
      ) : (
        <div className="-mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-2">
          {students.map((student) => (
            <StudentCard key={student.id} student={student} />
          ))}
        </div>
      )}

      <Link
        to="/students"
        className="inline-flex items-center gap-1.5 self-start font-label text-label-lg text-electric-blue hover:text-electric-blue-hover"
      >
        <span>Discover Students</span>
        <Icon name="arrow_forward" className="text-[18px]" />
      </Link>
    </section>
  );
}