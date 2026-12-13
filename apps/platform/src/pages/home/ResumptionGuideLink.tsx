import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '@fustechhub/ui';
import { Modal } from '../../components/Modal';
import { RESUMPTION_STEPS } from '../../constants/resumptionGuide';
import { secondaryButton } from '../../lib/ui';

const STORAGE_KEY = 'fustechhub:resumption-guide';

function readDone(): string[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]') as unknown;
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

// An interactive checklist. Progress is remembered in this browser. It is separate from Updates.
export function ResumptionGuideLink() {
  const [isOpen, setIsOpen] = useState(false);
  const [done, setDone] = useState<string[]>(readDone);
  const [expanded, setExpanded] = useState<string | null>(RESUMPTION_STEPS[0]?.id ?? null);

  function toggleDone(id: string) {
    setDone((previous) => {
      const next = previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id];
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* progress simply is not saved */
      }
      return next;
    });
  }

  const total = RESUMPTION_STEPS.length;
  const completed = RESUMPTION_STEPS.filter((step) => done.includes(step.id)).length;

  return (
    <>
      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="inline-flex items-center gap-2 rounded-full px-3 py-2 font-label text-label-lg text-electric-blue transition-colors duration-state-change hover:text-electric-blue-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue"
        >
          <Icon name="menu_book" className="text-[18px]" />
          <span>Resumption Guide</span>
          <Icon name="arrow_forward" className="text-[18px]" />
        </button>
      </div>

      {isOpen ? (
        <Modal
          title="Resumption Guide"
          onClose={() => setIsOpen(false)}
          footer={<button type="button" className={secondaryButton} onClick={() => setIsOpen(false)}>Close</button>}
        >
          <div className="mb-4 flex flex-col gap-2">
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {completed} of {total} done
            </p>
            <div className="h-2 overflow-hidden rounded-full bg-light-surface-container" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={completed}>
              <div className="h-full rounded-full bg-electric-blue transition-all" style={{ width: `${(completed / total) * 100}%` }} />
            </div>
          </div>

          <ul className="flex flex-col gap-2">
            {RESUMPTION_STEPS.map((step, index) => {
              const isDone = done.includes(step.id);
              const isExpanded = expanded === step.id;
              return (
                <li key={step.id} className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest">
                  <div className="flex items-center gap-3 px-3 py-3">
                    <input
                      type="checkbox"
                      checked={isDone}
                      onChange={() => toggleDone(step.id)}
                      aria-label={`Mark "${step.title}" as done`}
                      className="h-5 w-5 shrink-0 accent-electric-blue"
                    />
                    <button
                      type="button"
                      onClick={() => setExpanded(isExpanded ? null : step.id)}
                      aria-expanded={isExpanded}
                      className="flex flex-1 items-center justify-between gap-2 text-left"
                    >
                      <span className={`font-label text-label-lg ${isDone ? 'text-light-on-surface-variant line-through' : 'text-light-primary'}`}>
                        {index + 1}. {step.title}
                      </span>
                      <Icon name={isExpanded ? 'expand_less' : 'expand_more'} className="text-[20px] text-light-on-surface-variant" />
                    </button>
                  </div>
                  {isExpanded ? (
                    <div className="flex flex-col items-start gap-2 px-3 pb-3 pl-11">
                      <p className="font-body text-body-sm text-light-on-surface-variant">{step.body}</p>
                      <Link to={step.action.href} onClick={() => setIsOpen(false)} className="font-label text-label-md text-electric-blue hover:underline">
                        {step.action.label} →
                      </Link>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Modal>
      ) : null}
    </>
  );
}
