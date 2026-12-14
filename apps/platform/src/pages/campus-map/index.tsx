export default function CampusMapPage() {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-col items-center py-6 text-center">
      <svg viewBox="0 0 240 150" role="img" aria-label="Illustration of a map with a location pin" className="h-40 w-64 text-electric-blue">
        <rect x="10" y="20" width="220" height="110" rx="16" fill="currentColor" opacity="0.08" />
        <path d="M10 70 C60 50 90 95 140 72 S200 60 230 80" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="5 5" opacity="0.4" />
        <path d="M70 20 L90 130 M160 20 L145 130" stroke="currentColor" strokeWidth="1.5" opacity="0.2" />
        <path d="M120 38c-14 0-24 10-24 23 0 17 24 40 24 40s24-23 24-40c0-13-10-23-24-23z" fill="currentColor" opacity="0.9" />
        <circle cx="120" cy="61" r="8" fill="#fff" />
      </svg>
      <span className="mt-4 rounded-full bg-sky-tint px-3 py-1 font-label text-label-md tracking-wide text-electric-blue">COMING SOON</span>
      <h1 className="mt-3 font-headline text-headline-lg-mobile text-light-primary">Your Campus, Mapped for You.</h1>
      <p className="mt-3 font-body text-body-md text-light-on-surface text-pretty">
        We're preparing a better way to explore your campus. Soon, you'll be able to discover important locations, find facilities and navigate around campus with ease.
      </p>
      <p className="mt-3 font-body text-body-sm text-light-on-surface-variant text-pretty">
        The campus map will be available once our permanent campus location is officially established. Stay tuned!
      </p>
    </section>
  );
}
