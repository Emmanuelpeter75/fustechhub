import { useEffect, useState } from 'react';
import { CAMPUSES, FACULTIES, FACULTY_DEPARTMENTS, GENDER_OPTIONS, LEVELS } from '../../../constants/academic';
import { EMPTY_FILTERS, searchHobbyOptions, type HobbyOption, type StudentFilters } from '../../../services/studentDirectory';

interface FilterSheetProps {
  open: boolean;
  applied: StudentFilters;
  onClose: () => void;
  onApply: (filters: StudentFilters) => void;
  onClearAll: () => void;
}

function departmentsFor(faculty: string): readonly string[] {
  if (faculty) return FACULTY_DEPARTMENTS[faculty] ?? [];
  return Array.from(new Set(Object.values(FACULTY_DEPARTMENTS).flat())).sort();
}

const SELECT_CLASS =
  'w-full rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-electric-blue focus:outline-none focus:ring-2 focus:ring-electric-blue/20';
const CHIP_ACTIVE =
  'rounded-xl border border-electric-blue bg-sky-tint px-3 py-2 text-center font-label text-label-md text-electric-blue';
const CHIP_IDLE =
  'rounded-xl border border-light-outline-variant px-3 py-2 text-center font-label text-label-md text-light-on-surface-variant hover:bg-light-surface-container-low';

const HOBBY_ACTIVE =
  'rounded-full bg-electric-blue px-3 py-1.5 font-label text-label-md text-light-on-primary';
const HOBBY_IDLE =
  'rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-label text-label-md text-light-on-surface-variant hover:bg-light-surface-container-low';

// Shows the most popular hobbies first. Typing searches all hobbies, so the list never grows without limit.
function HobbyPicker({ selected, onToggle }: { selected: string[]; onToggle: (hobby: string) => void }) {
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<HobbyOption[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let current = true;
    const term = query.trim();
    const timer = setTimeout(() => {
      setStatus('loading');
      searchHobbyOptions(term)
        .then((rows) => {
          if (!current) return;
          setOptions(rows);
          setStatus('ready');
        })
        .catch(() => {
          if (current) setStatus('error');
        });
    }, term ? 250 : 0);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query]);

  const chosen = new Set(selected.map((hobby) => hobby.toLowerCase()));
  const suggestions = options.filter((option) => !chosen.has(option.hobby.toLowerCase()));

  return (
    <div className="flex flex-col gap-3">
      {selected.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {selected.map((hobby) => (
            <button key={hobby} type="button" aria-pressed="true" onClick={() => onToggle(hobby)} className={HOBBY_ACTIVE}>
              {hobby} ×
            </button>
          ))}
        </div>
      ) : null}

      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search hobbies, for example football"
        aria-label="Search hobbies"
        className={SELECT_CLASS}
      />

      <p className="font-label text-label-sm text-light-on-surface-variant">
        {query.trim() ? 'Matching hobbies' : 'Popular hobbies'}
      </p>

      {status === 'error' ? (
        <p className="font-body text-body-sm text-light-error">Hobbies could not be loaded.</p>
      ) : status === 'loading' && options.length === 0 ? (
        <p className="font-body text-body-sm text-light-on-surface-variant">Loading…</p>
      ) : suggestions.length === 0 ? (
        <p className="font-body text-body-sm text-light-on-surface-variant">
          {query.trim() ? 'No matching hobbies.' : 'No hobbies have been saved yet.'}
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((option) => (
            <button key={option.hobby} type="button" aria-pressed="false" onClick={() => onToggle(option.hobby)} className={HOBBY_IDLE}>
              {option.hobby} <span className="text-light-outline">· {option.count}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function FieldHeader({ label, showClear, onClear }: { label: string; showClear: boolean; onClear: () => void }) {
  return (
    <div className="flex items-center justify-between">
      <span className="font-label text-label-lg text-light-primary">{label}</span>
      {showClear && (
        <button type="button" onClick={onClear} className="font-label text-label-md text-electric-blue hover:text-electric-blue-hover">
          Clear
        </button>
      )}
    </div>
  );
}

export function FilterSheet({ open, applied, onClose, onApply, onClearAll }: FilterSheetProps) {
  const [draft, setDraft] = useState<StudentFilters>(applied);

  useEffect(() => {
    if (open) setDraft(applied);
  }, [open, applied]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const departments = departmentsFor(draft.faculty);

  function handleFacultyChange(faculty: string) {
    setDraft((prev) => {
      const allowed = departmentsFor(faculty);
      return { ...prev, faculty, department: allowed.includes(prev.department) ? prev.department : '' };
    });
  }

  function toggleHobby(hobby: string) {
    setDraft((prev) => ({
      ...prev,
      hobbies: prev.hobbies.includes(hobby)
        ? prev.hobbies.filter((item) => item !== hobby)
        : [...prev.hobbies, hobby],
    }));
  }

  function clearAll() {
    setDraft(EMPTY_FILTERS);
    onClearAll();
  }

  return (
    <>
      <div className="fixed inset-0 z-40 bg-hero-top/60" onClick={onClose} aria-hidden="true" />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="filter-sheet-title"
        className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85vh] flex-col rounded-t-2xl border-t border-light-outline-variant bg-light-surface-container-lowest md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:w-full md:max-w-md md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl md:border"
      >
        <div className="flex flex-col gap-2 border-b border-light-outline-variant/60 px-5 pb-3 pt-3">
          <div className="mx-auto h-1 w-10 rounded-full bg-light-outline-variant md:hidden" aria-hidden="true" />
          <div className="flex items-center justify-between">
            <h2 id="filter-sheet-title" className="font-headline text-headline-sm text-light-primary">
              Filters
            </h2>
            <button type="button" onClick={clearAll} className="font-label text-label-lg text-electric-blue hover:text-electric-blue-hover">
              Clear all
            </button>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-4">
          {/* 1. Faculty */}
          <div className="flex flex-col gap-2">
            <FieldHeader label="Faculty" showClear={!!draft.faculty} onClear={() => handleFacultyChange('')} />
            <select
              id="filter-faculty"
              value={draft.faculty}
              onChange={(event) => handleFacultyChange(event.target.value)}
              className={SELECT_CLASS}
            >
              <option value="">All Faculties</option>
              {FACULTIES.map((faculty) => (
                <option key={faculty} value={faculty}>
                  {faculty}
                </option>
              ))}
            </select>
          </div>

          {/* 2. Department */}
          <div className="flex flex-col gap-2">
            <FieldHeader
              label="Department"
              showClear={!!draft.department}
              onClear={() => setDraft((prev) => ({ ...prev, department: '' }))}
            />
            <select
              id="filter-department"
              value={draft.department}
              onChange={(event) => setDraft((prev) => ({ ...prev, department: event.target.value }))}
              className={SELECT_CLASS}
            >
              <option value="">All Departments</option>
              {departments.map((department) => (
                <option key={department} value={department}>
                  {department}
                </option>
              ))}
            </select>
          </div>

          {/* 3. Academic level */}
          <div className="flex flex-col gap-2">
            <FieldHeader
              label="Level"
              showClear={!!draft.level}
              onClear={() => setDraft((prev) => ({ ...prev, level: '' }))}
            />
            <div className="grid grid-cols-2 gap-2">
              {LEVELS.map((level) => {
                const active = draft.level === level;
                return (
                  <button
                    key={level}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDraft((prev) => ({ ...prev, level: prev.level === level ? '' : level }))}
                    className={active ? CHIP_ACTIVE : CHIP_IDLE}
                  >
                    {level}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Hobbies & interests (saved by students) */}
          <div className="flex flex-col gap-2">
            <FieldHeader
              label="Hobbies & Interests"
              showClear={draft.hobbies.length > 0}
              onClear={() => setDraft((prev) => ({ ...prev, hobbies: [] }))}
            />
            <HobbyPicker selected={draft.hobbies} onToggle={toggleHobby} />
          </div>

          {/* 5. Gender (added to the design) */}
          <div className="flex flex-col gap-2">
            <FieldHeader
              label="Gender"
              showClear={!!draft.gender}
              onClear={() => setDraft((prev) => ({ ...prev, gender: '' }))}
            />
            <div className="grid grid-cols-2 gap-2">
              {GENDER_OPTIONS.map((gender) => {
                const active = draft.gender === gender;
                return (
                  <button
                    key={gender}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDraft((prev) => ({ ...prev, gender: prev.gender === gender ? '' : gender }))}
                    className={active ? CHIP_ACTIVE : CHIP_IDLE}
                  >
                    {gender}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 6. Campus: only the three campuses FUSTECH Epe students are hosted at */}
          <div className="flex flex-col gap-2">
            <FieldHeader
              label="Campus"
              showClear={!!draft.campus}
              onClear={() => setDraft((prev) => ({ ...prev, campus: '' }))}
            />
            <div className="grid grid-cols-3 gap-2">
              {CAMPUSES.map((campus) => {
                const active = draft.campus === campus;
                return (
                  <button
                    key={campus}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDraft((prev) => ({ ...prev, campus: prev.campus === campus ? '' : campus }))}
                    className={active ? CHIP_ACTIVE : CHIP_IDLE}
                  >
                    {campus}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="border-t border-light-outline-variant/60 bg-light-surface-container-lowest px-5 py-4">
          <button
            type="button"
            onClick={() => onApply(draft)}
            className="w-full rounded-full bg-electric-blue py-3.5 font-label text-label-lg text-light-on-primary hover:bg-electric-blue-hover"
          >
            Show Students
          </button>
        </div>
      </div>
    </>
  );
}