// apps/platform/src/pages/oauth/ConsentPage.tsx (NEW)
// "Sign in with FUSTECHHub" consent screen. Supabase sends other apps (such as the marketplace) here.
import { useEffect, useState } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { supabase } from '@fustechhub/shared';
import { useSession } from '../../hooks/useSession';
import { cardClass, primaryButton, secondaryButton } from '../../lib/ui';

const SCOPE_LABELS: Record<string, string> = {
  openid: 'Confirm who you are',
  profile: 'Your name',
  email: 'Your email address',
};

interface Details {
  authorizationId: string;
  clientName: string;
  email: string;
  scopes: string[];
}

export default function ConsentPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const { session, isLoading } = useSession();
  const authorizationId = params.get('authorization_id') ?? '';
  const userId = session?.user.id ?? null;
  const [details, setDetails] = useState<Details | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isLoading || !userId) return;
    if (!authorizationId) {
      setError('This sign-in link is incomplete. Please go back to the app and try again.');
      return;
    }

    let active = true;
    supabase.auth.oauth.getAuthorizationDetails(authorizationId).then(({ data, error: loadError }) => {
      if (!active) return;
      if (loadError || !data) {
        setError(`This sign-in request could not be loaded. Please go back to the app and try again. (${loadError?.message ?? 'no details returned'})`);
        return;
      }
      if ('redirect_url' in data) {
        // The student already approved this app, so send them straight back.
        window.location.href = data.redirect_url;
        return;
      }
      setDetails({
        authorizationId: data.authorization_id,
        clientName: data.client.name,
        email: data.user.email,
        scopes: data.scope.split(' ').filter(Boolean),
      });
    });

    return () => {
      active = false;
    };
  }, [isLoading, userId, authorizationId]);

  async function decide(approve: boolean) {
    if (!details) return;
    setBusy(true);
    setError(null);
    const result = approve
      ? await supabase.auth.oauth.approveAuthorization(details.authorizationId)
      : await supabase.auth.oauth.denyAuthorization(details.authorizationId);
    if (result.error || !result.data) {
      setBusy(false);
      setError('We could not record your choice. Please try again.');
      return;
    }
    window.location.href = result.data.redirect_url;
  }

  if (isLoading) {
    return <p className="px-5 py-10 font-body text-body-md text-light-on-surface-variant">Loading…</p>;
  }

  if (!session) {
    // Not signed in: go to the login page, then come back here with the same request.
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }

  return (
    <section className="mx-auto flex min-h-[60vh] w-full max-w-md flex-col justify-center px-1 py-10">
      <div className={`${cardClass} flex flex-col gap-4 p-6`}>
        <h1 className="font-headline text-headline-lg-mobile text-light-primary">Sign in with FUSTECHHub</h1>

        {error ? (
          <p role="alert" className="font-body text-body-sm text-light-error">{error}</p>
        ) : null}

        {!details && !error ? (
          <p className="font-body text-body-md text-light-on-surface-variant">Checking your request…</p>
        ) : null}

        {details ? (
          <>
            <p className="font-body text-body-md text-light-on-surface text-pretty">
              <span className="font-title text-light-primary">{details.clientName}</span> wants to sign you in with your FUSTECHHub account.
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">Signed in as {details.email}</p>
            <ul className="flex list-disc flex-col gap-1 pl-5 font-body text-body-sm text-light-on-surface">
              {details.scopes.map((scope) => (
                <li key={scope}>{SCOPE_LABELS[scope] ?? scope}</li>
              ))}
            </ul>
            <div className="flex gap-3">
              <button type="button" className={`${secondaryButton} flex-1`} disabled={busy} onClick={() => void decide(false)}>
                Cancel
              </button>
              <button type="button" className={`${primaryButton} flex-1`} disabled={busy} onClick={() => void decide(true)}>
                {busy ? 'Please wait…' : 'Allow'}
              </button>
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}