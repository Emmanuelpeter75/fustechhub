import { Link } from 'react-router-dom';
import { Icon } from '@fustechhub/ui';
import { CAMPUSLY_AI_URL } from '../../app/navigation';

const primaryButtonClass =
  'inline-flex w-full items-center justify-center gap-2 rounded-full bg-electric-blue px-6 py-3.5 font-label text-label-lg text-light-on-primary transition-colors duration-state-change hover:bg-electric-blue-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-bright';

const secondaryButtonClass =
  'inline-flex w-full items-center justify-center gap-2 rounded-full border border-glass-border bg-glass-surface/70 px-6 py-3.5 font-label text-label-lg text-light-on-primary transition-colors duration-state-change hover:bg-glass-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-bright';

export function HeroSection() {
  return (
    <section className="-mx-4 -mt-5 flex flex-col items-center gap-7 bg-gradient-to-b from-hero-top via-navy-deep to-hero-bottom px-6 pb-8 pt-12 text-center text-light-on-primary">
      <div className="inline-flex items-center gap-1.5 rounded-full border border-glass-border/70 bg-glass-surface/60 px-3.5 py-1.5">
        <Icon name="location_on" className="text-[15px] text-sky-bright" />
        <span className="font-label text-label-md text-light-on-primary-container">
          FUSTECH Epe · Student Platform
        </span>
      </div>

      <div className="flex max-w-sm flex-col items-center gap-4">
        <h1 className="font-display text-display-lg-mobile text-balance text-light-on-primary">
          Your Campus.
          <br />
          Your People.
          <br />
          Your Community.
        </h1>
        <p className="font-body text-body-md text-pretty text-light-on-primary-container">
          Meet pioneer coursemates, find student accommodation near Epe, and get instant answers — all in one
          place.
        </p>
      </div>

      <div className="flex w-full max-w-xs flex-col gap-3 pt-1">
        <Link to="/students" className={primaryButtonClass}>
          Find Coursemates &amp; Friends
        </Link>
        <Link to={CAMPUSLY_AI_URL} className={secondaryButtonClass}>
          Chat with Campusly AI
        </Link>
      </div>

      <p className="font-label text-label-md text-light-on-primary-container">
        Pioneer students · Housing · Campusly AI
      </p>

      <a
        href="#explore"
        aria-label="Scroll to explore"
        className="pt-1 text-light-on-primary-container hover:text-light-on-primary"
      >
        <Icon name="keyboard_arrow_down" className="text-[24px]" />
      </a>
    </section>
  );
}