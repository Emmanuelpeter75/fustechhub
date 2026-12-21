import { Link } from 'react-router-dom';

export function AboutSection() {
  return (
    <section
      id="about"
      className="-mx-4 border-y border-light-outline-variant/60 bg-light-surface-container-lowest px-4 py-10"
    >
      <div className="flex flex-col gap-3">
        <h2 className="font-headline text-headline-lg-mobile text-balance text-light-primary">
          Everything you need for your FUSTECH journey.
        </h2>
        <p className="font-body text-body-md text-pretty text-light-on-surface-variant">
          FUSTECHHub is an all-in-one digital platform designed to make university life easier. Discover and
          connect with fellow students, find accommodation, explore campus locations, access useful university
          information and chat with Campusly AI — all in one place.
        </p>
        <Link
          to="/about"
          className="mt-1 inline-flex w-fit rounded-full bg-electric-blue px-5 py-2.5 font-label text-label-lg text-light-on-primary hover:bg-electric-blue-hover"
        >
          Learn More
        </Link>
      </div>
    </section>
  );
}