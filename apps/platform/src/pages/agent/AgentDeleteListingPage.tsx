import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { StateMessage } from '@fustechhub/ui';
import { formatNaira } from '@fustechhub/shared';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useSignedUrls } from '../../hooks/useSignedUrls';
import { formatDate } from '../../lib/ui';
import { STATUS_META } from '../../lib/listingStatus';
import { fetchAgentListings, requestListingDeletion } from '../../services/agent';
import { AgentPageHeader } from './AgentLayout';

export default function AgentDeleteListingPage() {
  const { listingId } = useParams();
  const navigate = useNavigate();
  const { data, error, isLoading, reload } = useAsyncData(fetchAgentListings);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const listing = data?.find((l) => l.id === listingId);
  const urls = useSignedUrls([listing?.image_keys[0]]);
  const cover = listing?.image_keys[0] ? urls[listing.image_keys[0]] : undefined;
  const alreadyPending = listing?.pending_kind === 'delete';
  const showModal = Boolean(listing) && !submitted && !alreadyPending && listing?.status !== 'removed';

  async function confirm() {
    if (!listing) return;
    setBusy(true);
    setActionError(null);
    try {
      await requestListingDeletion(listing.id);
      setSubmitted(true);
      reload();
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  const statusLabel = submitted ? STATUS_META.deletion_pending : listing ? STATUS_META[listing.display_status] : null;

  return (
    <>
      <AgentPageHeader title="My Listings — Request Deletion" />
      <main className="flex w-full max-w-4xl flex-1 flex-col gap-5 p-4 sm:p-6 lg:p-8">
        {isLoading ? <p className="text-sm text-light-on-surface-variant">Loading…</p> : null}
        {error ? <StateMessage icon="error" title="Could not load the listing" description={error} actionLabel="Try again" onAction={reload} /> : null}
        {data && !listing ? <StateMessage icon="search_off" title="Listing not found" description="It may belong to a different account." /> : null}

        {submitted || alreadyPending ? (
          <div className="flex items-start gap-3 rounded-2xl border border-light-outline-variant bg-sky-tint p-5">
            <span className="material-symbols-outlined mt-0.5 shrink-0 text-[22px] text-electric-blue" aria-hidden="true">hourglass_top</span>
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-lg text-light-primary">Deletion Request Submitted</span>
              <p className="font-body text-body-md text-light-on-surface-variant">Your deletion request has been submitted and is awaiting Admin approval.</p>
            </div>
          </div>
        ) : null}

        {listing && statusLabel ? (
          <article className="flex flex-col overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest sm:flex-row">
            {cover ? <img loading="lazy" decoding="async" src={cover} alt="" className="h-44 w-full shrink-0 object-cover sm:h-auto sm:w-56" /> : <div className="h-44 w-full shrink-0 bg-light-surface-container sm:h-auto sm:w-56" />}
            <div className="flex flex-1 flex-col justify-between gap-3 p-5">
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded-full px-3 py-1 font-label text-label-sm ${statusLabel.badge}`}>{statusLabel.label}</span>
                  <span className="font-body text-body-sm tabular-nums text-light-on-surface-variant">Submitted {formatDate(listing.created_at)}</span>
                </div>
                <h2 className="font-headline text-title-lg text-light-primary">{listing.title}</h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">{listing.area} · {formatNaira(listing.annual_price_naira)} / year</p>
              </div>
              <div className="pt-2">
                <Link to="/agent/listings" className="inline-flex rounded-xl bg-light-surface-container-low px-4 py-2 font-label text-label-md text-light-primary">Back to My Listings</Link>
              </div>
            </div>
          </article>
        ) : null}
      </main>

      {showModal && listing ? (
        <div role="dialog" aria-modal="true" aria-labelledby="delete-title" className="fixed inset-0 z-50 flex items-center justify-center bg-hero-top/70 px-4">
          <div className="flex w-full max-w-md flex-col gap-4 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-6 shadow-2xl">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-light-error-container text-light-on-error-container">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">delete_forever</span>
            </div>
            <div className="flex flex-col gap-1.5">
              <h2 id="delete-title" className="font-headline text-headline-sm text-light-primary">Request Listing Deletion?</h2>
              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                <span className="font-label text-light-primary">{listing.title}</span> will be submitted to Admin for removal approval. Agents cannot permanently delete listings directly. A published listing will remain visible until Admin approves this request.
              </p>
            </div>
            {actionError ? <p role="alert" className="font-body text-body-sm text-light-error">{actionError}</p> : null}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button type="button" onClick={() => navigate('/agent/listings')} disabled={busy} className="rounded-xl bg-light-surface-container-low px-4 py-2.5 font-label text-label-lg text-light-on-surface">Cancel</button>
              <button type="button" onClick={() => void confirm()} disabled={busy} className="rounded-xl bg-light-error px-5 py-2.5 font-label text-label-lg text-light-on-error disabled:opacity-60">
                {busy ? 'Submitting…' : 'Request Deletion'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
