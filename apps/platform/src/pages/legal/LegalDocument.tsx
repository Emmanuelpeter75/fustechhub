import { Link } from 'react-router-dom';
import { cardClass } from '../../lib/ui';
import { LEGAL_EFFECTIVE_DATE, LEGAL_LAST_UPDATED } from './legalDates';

export interface LegalSection {
  title: string;
  paragraphs?: string[];
  items?: string[];
}

interface Props {
  title: string;
  intro: string;
  sections: LegalSection[];
}

// Shared layout for the Privacy Policy and Terms pages.
export default function LegalDocument({ title, intro, sections }: Props) {
  return (
    <article className="mx-auto w-full max-w-3xl">
      <h1 className="font-headline text-headline-lg-mobile text-light-primary">{title}</h1>
      <p className="mt-2 font-label text-label-md text-light-on-surface-variant">
        Effective: {LEGAL_EFFECTIVE_DATE} · Last updated: {LEGAL_LAST_UPDATED}
      </p>
      <p className="mt-4 font-body text-body-md text-light-on-surface text-pretty">{intro}</p>

      <div className="mt-5 flex flex-col gap-4">
        {sections.map((s, i) => (
          <section key={s.title} className={`${cardClass} p-5`}>
            <h2 className="font-title text-title-md text-light-primary">{i + 1}. {s.title}</h2>
            {s.paragraphs?.map((p) => (
              <p key={p} className="mt-2 font-body text-body-sm text-light-on-surface text-pretty">{p}</p>
            ))}
            {s.items && (
              <ul className="mt-2 list-disc space-y-1 pl-5 font-body text-body-sm text-light-on-surface">
                {s.items.map((it) => <li key={it} className="text-pretty">{it}</li>)}
              </ul>
            )}
          </section>
        ))}
      </div>

      <p className="mt-6 font-body text-body-sm text-light-on-surface-variant">
        Questions? Visit our <Link to="/contact" className="text-electric-blue hover:underline">Contact page</Link>.
      </p>
    </article>
  );
}
