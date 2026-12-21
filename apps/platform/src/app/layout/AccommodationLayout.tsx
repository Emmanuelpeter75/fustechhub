import { Link, Outlet } from 'react-router-dom';
import { useIsAgent } from '../../hooks/useIsAgent';
import { useSession } from '../../hooks/useSession';
import { AppLayout } from './AppLayout';

// The Accommodation pages are open to everyone.
//  * Signed-in students get the normal app layout.
//  * Visitors and agents get a light header and footer (no student features).
export function AccommodationLayout() {
  const { session, isLoading } = useSession();
  const accountType = useIsAgent(session?.user.id ?? null);

  if (isLoading || accountType === 'unknown') {
    return <p className="px-5 py-10 text-sm text-light-on-surface-variant">Loading…</p>;
  }
  if (session && accountType === 'other') {
    return <AppLayout />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-light-surface text-light-on-surface">
      <header className="sticky top-0 z-30 border-b border-glass-border/30 bg-hero-top">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 py-3.5">
          <Link to="/accommodation" className="flex items-center gap-2.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-bright">
            <img loading="lazy" decoding="async" src="/logo.png" alt="" aria-hidden="true" className="h-8 w-8 shrink-0 rounded-lg object-contain" />
            <span className="font-headline text-title-md leading-none text-light-on-primary">FUSTECHHub</span>
          </Link>
          <nav aria-label="Accommodation" className="flex items-center gap-2">
            {accountType === 'agent' ? (
              <Link to="/agent" className="rounded-full bg-electric-blue px-4 py-2 font-label text-label-md text-light-on-primary hover:bg-electric-blue-hover">Agent Portal</Link>
            ) : (
              <>
                <Link to="/login" className="rounded-full border border-glass-border/70 bg-glass-surface/60 px-4 py-2 font-label text-label-md text-light-on-primary hover:bg-glass-surface">Student Sign In</Link>
                <Link to="/agent" className="hidden rounded-full bg-electric-blue px-4 py-2 font-label text-label-md text-light-on-primary hover:bg-electric-blue-hover sm:inline-flex">Agent Portal</Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5">
        <Outlet />
      </main>
      <footer className="bg-hero-top px-5 py-8 text-light-on-primary">
        <div className="mx-auto flex max-w-5xl flex-col gap-2">
          <p className="font-body text-body-sm text-light-on-primary-container text-pretty">
            Disclaimer: FUSTECHHub is an independent digital platform created for students of the Federal University of Science and Technology, Epe (FUSTECH). It is not an official university website.
          </p>
          <nav aria-label="Legal" className="flex gap-4 font-label text-label-md text-light-on-primary">
            <Link to="/about" className="hover:underline">About</Link>
            <Link to="/faq" className="hover:underline">FAQ</Link>
            <Link to="/contact" className="hover:underline">Contact</Link>
            <Link to="/privacy" className="hover:underline">Privacy</Link>
            <Link to="/terms" className="hover:underline">Terms</Link>
          </nav>
          <p className="font-label text-label-md text-sky-bright">Your Campus. Your People. Your Community.</p>
        </div>
      </footer>
    </div>
  );
}
