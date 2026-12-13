import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { StateMessage } from '@fustechhub/ui';
import { useAsyncData } from '../../hooks/useAsyncData';
import { fetchAgentListings, requestListingEdit } from '../../services/agent';
import { STATUS_META } from '../../lib/listingStatus';
import { AgentPageHeader } from './AgentLayout';
import ListingForm from './ListingForm';

export default function AgentEditListingPage() {
  const { listingId } = useParams();
  const navigate = useNavigate();
  const { data, error, isLoading, reload } = useAsyncData(fetchAgentListings);
  const [outcome, setOutcome] = useState<'updated' | 'requested' | null>(null);

  const listing = data?.find((l) => l.id === listingId);
  const hasPending = Boolean(listing?.pending_kind);
  const isLive = listing?.status === 'published';
  const blocked = !listing || listing.status === 'removed' || hasPending;

  return (
    <>
      <AgentPageHeader
        title={listing ? `Edit Listing: ${listing.title}` : 'Edit Listing'}
        subtitle={listing ? `Current Status: ${STATUS_META[listing.display_status].label} · Edits require Admin approval before going live` : undefined}
        action={<Link to="/agent/listings" className="shrink-0 rounded-xl border border-light-outline-variant px-4 py-2 font-label text-label-md text-light-primary hover:bg-light-surface-container-low">Back</Link>}
      />
      <main className="flex w-full max-w-4xl flex-1 flex-col gap-6 p-4 sm:p-6 lg:p-8">
        {isLoading ? <p className="text-sm text-light-on-surface-variant">Loading…</p> : null}
        {error ? <StateMessage icon="error" title="Could not load the listing" description={error} actionLabel="Try again" onAction={reload} /> : null}
        {data && !listing ? <StateMessage icon="search_off" title="Listing not found" description="It may belong to a different account." /> : null}

        {listing ? (
          <>
            {isLive ? (
              <div className="flex items-start gap-3 rounded-2xl border border-light-outline-variant bg-sky-tint/70 p-4">
                <span className="material-symbols-outlined mt-0.5 shrink-0 text-[20px] text-electric-blue" aria-hidden="true">info</span>
                <p className="font-body text-body-sm text-light-on-surface text-pretty">
                  Editing a published listing does not immediately change the public version. Your current published listing remains visible to students until Admin approves your changes.
                </p>
              </div>
            ) : null}

            {listing.status === 'rejected' && listing.rejection_note ? (
              <p className="rounded-xl bg-light-error-container px-4 py-3 font-body text-body-sm text-light-on-error-container">Admin feedback: {listing.rejection_note}</p>
            ) : null}
            {listing.display_status === 'changes_not_approved' && listing.last_rejection_note ? (
              <p className="rounded-xl bg-light-error-container px-4 py-3 font-body text-body-sm text-light-on-error-container">Admin feedback on your last request: {listing.last_rejection_note}</p>
            ) : null}

            {outcome ? (
              <div className="flex items-start gap-3 rounded-2xl bg-light-secondary-container p-5 text-light-on-secondary-container">
                <span className="material-symbols-outlined mt-0.5 shrink-0 text-[22px]" aria-hidden="true">hourglass_top</span>
                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-lg">{outcome === 'requested' ? 'Edit Pending Approval' : 'Listing updated'}</span>
                  <p className="font-body text-body-md">
                    {outcome === 'requested'
                      ? 'Your changes have been submitted and are awaiting approval. Your current published listing remains unchanged until approval.'
                      : 'Your changes were saved. The listing is still waiting for Admin approval.'}
                  </p>
                </div>
              </div>
            ) : blocked ? (
              <div className="flex items-start gap-3 rounded-2xl bg-light-secondary-container p-5 text-light-on-secondary-container">
                <span className="material-symbols-outlined mt-0.5 shrink-0 text-[22px]" aria-hidden="true">hourglass_top</span>
                <p className="font-body text-body-md">
                  {listing.status === 'removed'
                    ? 'This listing has been removed and cannot be edited.'
                    : listing.pending_kind === 'delete'
                      ? 'A deletion request is awaiting Admin approval, so this listing cannot be edited.'
                      : 'Your changes have been submitted and are awaiting approval. You can edit again once Admin has reviewed them.'}
                </p>
              </div>
            ) : (
              <ListingForm
                initial={listing}
                submitLabel={isLive ? 'Submit Changes for Approval' : listing.status === 'rejected' ? 'Resubmit for Approval' : 'Save Changes'}
                cancelTo="/agent/listings"
                onSubmit={async (fields) => {
                  const result = await requestListingEdit(listing.id, fields);
                  setOutcome(result);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  window.setTimeout(() => navigate('/agent/listings'), 2200);
                }}
              />
            )}
          </>
        ) : null}
      </main>
    </>
  );
}
