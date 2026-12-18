// apps/platform/src/pages/find-students/FindStudentsPage.tsx (replace)
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FilterSheet } from './components/FilterSheet';
import { StudentCard } from './components/StudentCard';
import {
  EMPTY_FILTERS,
  countActiveFilters,
  describeError,
  fetchStudentPage,
  type SortOption,
  type StudentFilters,
  type StudentPreview,
} from '../../services/studentDirectory';

const SEARCH_DEBOUNCE_MS = 300;

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'recent', label: 'Recently Joined' },
  { value: 'az', label: 'Name A–Z' },
];

type LoadStatus = 'loading' | 'ready' | 'error';

function useDebouncedValue<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

export default function FindStudentsPage() {
  const navigate = useNavigate();

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, SEARCH_DEBOUNCE_MS);

  const [filters, setFilters] = useState<StudentFilters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<SortOption>('recent');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);

  const [students, setStudents] = useState<StudentPreview[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Ignores responses from requests that were overtaken by a newer one.
  const requestRef = useRef(0);
  const activeCount = countActiveFilters(filters);

  const runQuery = useCallback(
    async (pageToLoad: number, append: boolean) => {
      const token = ++requestRef.current;
      setErrorMessage(null);
      if (append) setLoadingMore(true);
      else setStatus('loading');

      try {
        const result = await fetchStudentPage({
          search: debouncedSearch,
          filters,
          sort,
          page: pageToLoad,
        });
        if (token !== requestRef.current) return;

        setStudents((prev) => (append ? [...prev, ...result.students] : result.students));
        setTotal(result.total);
        setHasMore(result.hasMore);
        setPage(pageToLoad);
        setStatus('ready');
      } catch (error) {
        if (token !== requestRef.current) return;
        setErrorMessage(describeError(error));
        if (!append) setStatus('error');
      } finally {
        if (token === requestRef.current) setLoadingMore(false);
      }
    },
    [debouncedSearch, filters, sort],
  );

  useEffect(() => {
    void runQuery(0, false);
  }, [runQuery]);

  function clearAllFilters() {
    setFilters(EMPTY_FILTERS);
    setSearchInput('');
  }

  const chips: { key: string; label: string; onRemove: () => void }[] = [];
  if (filters.faculty) {
    chips.push({ key: 'faculty', label: filters.faculty, onRemove: () => setFilters((f) => ({ ...f, faculty: '' })) });
  }
  if (filters.department) {
    chips.push({ key: 'department', label: filters.department, onRemove: () => setFilters((f) => ({ ...f, department: '' })) });
  }
  if (filters.level) {
    chips.push({ key: 'level', label: filters.level, onRemove: () => setFilters((f) => ({ ...f, level: '' })) });
  }
  if (filters.gender) {
    chips.push({ key: 'gender', label: filters.gender, onRemove: () => setFilters((f) => ({ ...f, gender: '' })) });
  }
  if (filters.campus) {
    chips.push({ key: 'campus', label: filters.campus, onRemove: () => setFilters((f) => ({ ...f, campus: '' })) });
  }
  filters.hobbies.forEach((hobby) => {
    chips.push({
      key: `hobby-${hobby}`,
      label: hobby,
      onRemove: () => setFilters((f) => ({ ...f, hobbies: f.hobbies.filter((item) => item !== hobby) })),
    });
  });

  const trimmedSearch = debouncedSearch.trim();
  const emptyCopy =
    activeCount > 0
      ? {
          title: 'No students matching selected filters',
          description: 'Try clearing one or more filters to browse more students.',
        }
      : trimmedSearch
        ? {
            title: 'No search results',
            description: `No FUSTECH students matched "${trimmedSearch}".`,
          }
        : {
            title: 'No students yet',
            description: 'No student profiles are available right now. Check back soon.',
          };

  const resultsLabel =
    status === 'ready' ? (total === 1 ? '1 student' : `${total} students`) : 'Loading students…';

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-5 pb-28 pt-6 md:px-8 md:pb-12">
      <section className="flex flex-col gap-1.5">
        <h1 className="text-balance font-headline text-headline-lg-mobile text-light-primary md:text-headline-lg">
          Find Students
        </h1>
        <p className="text-pretty font-body text-body-md text-light-on-surface-variant">
          Discover and connect with students across FUSTECH.
        </p>
      </section>

      <section aria-label="Search and filter students" className="flex flex-col gap-3">
        <div className="relative">
          <span
            className="material-symbols-outlined pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-light-on-surface-variant"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search by name or username..."
            aria-label="Search by name or username"
            className="w-full rounded-xl border border-light-outline-variant bg-light-surface-container-lowest py-3 pl-11 pr-4 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-electric-blue focus:outline-none focus:ring-2 focus:ring-electric-blue/20"
          />
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 font-label text-label-lg text-light-primary transition-colors duration-state-change hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              tune
            </span>
            <span>Filters</span>
            {activeCount > 0 && (
              <span className="rounded-full bg-electric-blue px-2 py-0.5 font-label text-label-md leading-none text-light-on-primary">
                {activeCount}
              </span>
            )}
          </button>

          <div className="relative flex-1">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={sortOpen}
              onClick={() => setSortOpen((open) => !open)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 font-label text-label-lg text-light-primary transition-colors duration-state-change hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                swap_vert
              </span>
              <span>{SORT_OPTIONS.find((option) => option.value === sort)?.label}</span>
            </button>

            {sortOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full z-20 mt-2 flex w-48 flex-col gap-0.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-1.5 shadow-lg"
              >
                {SORT_OPTIONS.map((option) => {
                  const active = option.value === sort;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => {
                        setSort(option.value);
                        setSortOpen(false);
                      }}
                      className={
                        active
                          ? 'flex w-full items-center justify-between rounded-lg bg-sky-tint px-3 py-2 text-left font-label text-label-lg text-light-primary'
                          : 'flex w-full items-center justify-between rounded-lg px-3 py-2 text-left font-label text-label-lg text-light-on-surface-variant hover:bg-light-surface-container-low'
                      }
                    >
                      <span>{option.label}</span>
                      {active && (
                        <span className="material-symbols-outlined text-[18px] text-electric-blue" aria-hidden="true">
                          check
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {chips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {chips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onRemove}
                className="inline-flex items-center gap-1 rounded-full bg-sky-tint px-3 py-1 font-label text-label-md text-light-secondary"
              >
                <span>{chip.label}</span>
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  close
                </span>
              </button>
            ))}
            <button
              type="button"
              onClick={clearAllFilters}
              className="font-label text-label-md text-electric-blue hover:text-electric-blue-hover"
            >
              Clear all
            </button>
          </div>
        )}
      </section>

      <div className="flex items-center justify-between">
        <p aria-live="polite" className="font-label text-label-md text-light-on-surface-variant">
          {resultsLabel}
        </p>
        <button
          type="button"
          onClick={() => void runQuery(0, false)}
          className="inline-flex items-center gap-1 font-label text-label-md text-electric-blue hover:text-electric-blue-hover"
        >
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
            refresh
          </span>
          <span>Refresh</span>
        </button>
      </div>

      {status === 'ready' && errorMessage && (
        <div role="alert" className="rounded-xl bg-light-error-container px-4 py-3 font-body text-body-sm text-light-on-error-container">
          {errorMessage}
        </div>
      )}

      {status === 'loading' && (
        <div
          aria-busy="true"
          aria-label="Loading student profiles"
          className="divide-y divide-light-outline-variant/60 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest"
        >
          {[0, 1, 2].map((item) => (
            <div key={item} className="flex animate-pulse items-start gap-3.5 p-4">
              <div className="h-12 w-12 shrink-0 rounded-full bg-light-surface-container" />
              <div className="flex flex-1 flex-col gap-2">
                <div className="h-4 w-32 rounded bg-light-surface-container" />
                <div className="h-3.5 w-48 rounded bg-light-surface-container-low" />
                <div className="h-3.5 w-full rounded bg-light-surface-container-low" />
              </div>
            </div>
          ))}
        </div>
      )}

      {status === 'error' && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest px-6 py-10 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-light-error-container">
            <span className="material-symbols-outlined text-[24px] text-light-error" aria-hidden="true">
              wifi_off
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <h2 className="font-title text-title-md text-light-primary">Could not load students</h2>
            <p className="text-pretty font-body text-body-md text-light-on-surface-variant">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => void runQuery(0, false)}
            className="mt-1 inline-flex items-center justify-center rounded-full bg-electric-blue px-5 py-2.5 font-label text-label-lg text-light-on-primary hover:bg-electric-blue-hover"
          >
            Try again
          </button>
        </div>
      )}

      {status === 'ready' && students.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest px-6 py-10 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-sky-tint">
            <span className="material-symbols-outlined text-[24px] text-electric-blue" aria-hidden="true">
              person_search
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <h2 className="font-title text-title-md text-light-primary">{emptyCopy.title}</h2>
            <p className="text-pretty font-body text-body-md text-light-on-surface-variant">{emptyCopy.description}</p>
          </div>
          {(activeCount > 0 || trimmedSearch) && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="mt-1 inline-flex items-center justify-center rounded-full bg-electric-blue px-5 py-2.5 font-label text-label-lg text-light-on-primary hover:bg-electric-blue-hover"
            >
              Clear Filters
            </button>
          )}
        </div>
      )}

      {status === 'ready' && students.length > 0 && (
        <section aria-label="Student directory" className="flex flex-col gap-4">
          <div className="divide-y divide-light-outline-variant/60 overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest">
            {students.map((student) => (
              <StudentCard
                key={student.id}
                student={student}
                onOpen={(selected) => navigate(`/students/${selected.id}`)}
              />
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => void runQuery(page + 1, true)}
                disabled={loadingMore}
                className="rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-5 py-2.5 font-label text-label-lg text-light-primary hover:bg-light-surface-container-low disabled:opacity-60"
              >
                {loadingMore ? 'Loading…' : 'Load more students'}
              </button>
            </div>
          )}
        </section>
      )}

      <FilterSheet
        open={sheetOpen}
        applied={filters}
        onClose={() => setSheetOpen(false)}
        onApply={(next) => {
          setFilters(next);
          setSheetOpen(false);
        }}
        onClearAll={() => setFilters(EMPTY_FILTERS)}
      />
    </div>
  );
}