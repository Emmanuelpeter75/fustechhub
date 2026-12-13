import { useState } from 'react';

const PARAGRAPHS = [
  'FUSTECHHub is an independent accommodation listing platform. We help students discover properties and connect directly with accommodation agents.',
  'Although agent contact details are verified, FUSTECHHub does not physically inspect properties or guarantee their ownership, condition, availability, rental terms or authenticity.',
  "Always visit and physically inspect a property before making any payment. Confirm the agent's authority to rent the property and agree on all terms before transferring money.",
  'FUSTECHHub does not collect rent or process accommodation payments. All property transactions are arranged directly between students and agents.',
  'Please report suspicious listings or agents to the platform.',
];

interface Props {
  // On the details page the notice can be folded away; on the list it is shown in full.
  collapsible?: boolean;
  id?: string;
}

export function SafetyNotice({ collapsible = false, id }: Props) {
  const [open, setOpen] = useState(!collapsible);

  return (
    <section id={id} aria-labelledby={`${id ?? 'safety'}-title`} className="rounded-2xl border border-light-outline-variant bg-light-surface-container-low p-4">
      <div className="flex items-start gap-3">
        <span className="material-symbols-outlined mt-0.5 shrink-0 text-[22px] text-warning" aria-hidden="true">shield</span>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {collapsible ? (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <h2 id={`${id ?? 'safety'}-title`} className="font-title text-title-md text-light-primary">Important Accommodation Safety Notice</h2>
              <span className="material-symbols-outlined shrink-0 text-light-on-surface-variant" aria-hidden="true">{open ? 'expand_less' : 'expand_more'}</span>
            </button>
          ) : (
            <h2 id={`${id ?? 'safety'}-title`} className="font-title text-title-md text-light-primary">Important Accommodation Safety Notice</h2>
          )}
          {open ? (
            <div className="flex flex-col gap-2">
              {PARAGRAPHS.map((text) => (
                <p key={text} className="font-body text-body-sm text-light-on-surface-variant text-pretty">{text}</p>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
