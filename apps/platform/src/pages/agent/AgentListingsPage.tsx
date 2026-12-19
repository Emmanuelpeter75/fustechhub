import { useState } from 'react';
import { Link } from 'react-router-dom';
import { StateMessage } from '@fustechhub/ui';
import { formatNaira } from '@fustechhub/shared';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useSignedUrls } from '../../hooks/useSignedUrls';
import { formatDate } from '../../lib/ui';
import { STATUS_META } from '../../lib/listingStatus';
import { fetchAgentListings, type AgentListing, type DisplayStatus } from '../../services/agent';
import { AgentPageHeader } from './AgentLayout';
import { Modal } from '../../components/Modal';
import { secondaryButton } from '../../lib/ui';
import { ShareButton } from '../../components/ShareButton';

type Filter = 'all' | 'published' | 'pending' | 'edit_pending' | 'deletion_pending' | 'changes_not_approved';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'published', label: 'Published' },
  { id: 'pending', label: 'Pending Approval' },
  { id: 'edit_pending', label: 'Edit Pending Approval' },
  { id: 'deletion_pending', label: 'Deletion Pending Approval' },
  { id: 'changes_not_approved', label: 'Changes Not Approved' },
];

function matches(status: DisplayStatus, filter: Filter): boolean {
  if (filter === 'all') return true;
  if (filter === 'changes_not_approved') return status === 'changes_not_approved' || status === 'rejected';
  return status === filter;
}

export default function AgentListingsPage() {
  const { data, error, isLoading, reload } = useAsyncData(fetchAgentListings);
  const [filter, setFilter] = useState<Filter>('all');
  const [viewing, setViewing] = useState<AgentListing | null>(null);
  const [photo, setPhoto] = useState(0);

  const listings = data ?? [];
  const visible = listings.filter((l) => matches(l.display_status, filter));
  const urls = useSignedUrls(listings.flatMap((l) => l.image_keys));

  return (
    <>
      <AgentPageHeader
        title="My Listings"
        subtitle="Only your submitted properties appear here. All changes require Admin approval."
        action={
          <Link to="/agent/listings/new" className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-electric-blue px-4 py-2.5 font-label text-label-md text-light-on-primary hover:bg-electric-blue-hover">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
            <span className="hidden sm:inline">Add New Listing</span>
            <span className="sm:hidden">Add</span>
          </Link>
        }
      />
      <main className="flex w-full max-w-6xl flex-1 flex-col gap-5 p-4 sm:p-6 lg:p-8">
        <nav aria-label="Filter listings by status" className="flex flex-wrap items-center gap-2">
          {FILTERS.map((f) => {
            const count = f.id === 'all' ? listings.length : listings.filter((l) => matches(l.display_status, f.id)).length;
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`rounded-full px-4 py-1.5 font-label text-label-md ${
                  active ? 'bg-electric-blue text-light-on-primary' : 'border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant'
                }`}
              >
                {f.label}{f.id === 'all' || count > 0 ? ` (${count})` : ''}
              </button>
            );
          })}
        </nav>

        {isLoading ? <p className="text-sm text-light-on-surface-variant">Loading…</p> : null}
        {error ? <StateMessage icon="error" title="Could not load your listings" description={error} actionLabel="Try again" onAction={reload} /> : null}
        {data && listings.length === 0 ? (
          <StateMessage icon="add_home" title="No listings yet" description="Add your first property to submit it for approval." actionLabel="Add New Listing" onAction={() => window.location.assign('/agent/listings/new')} />
        ) : null}
        {data && listings.length > 0 && visible.length === 0 ? <StateMessage icon="inbox" title="Nothing in this status" /> : null}

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {visible.map((l) => {
            const meta = STATUS_META[l.display_status];
            const note = l.display_status === 'changes_not_approved' || l.display_status === 'rejected'
              ? `Admin feedback: ${l.rejection_note ?? l.last_rejection_note ?? 'Please review and resubmit.'}`
              : meta.note;
            const cover = l.image_keys[0] ? urls[l.image_keys[0]] : undefined;
            const locked = l.display_status === 'removed' || l.display_status === 'deletion_pending';
            const editLocked = locked || l.display_status === 'edit_pending';
            return (
              <article key={l.id} className="flex flex-col justify-between overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest">
                {cover ? <img loading="lazy" decoding="async" src={cover} alt={l.title} className="h-44 w-full object-cover" /> : <div className="h-44 w-full bg-light-surface-container" />}
                <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div className="flex flex-col gap-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`rounded-full px-3 py-1 font-label text-label-sm ${meta.badge}`}>{meta.label}</span>
                      <span className="font-body text-body-sm tabular-nums text-light-on-surface-variant">Submitted {formatDate(l.created_at)}</span>
                    </div>
                    <h2 className="font-headline text-title-md text-light-primary">{l.title}</h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {l.area} · <span className="font-label text-light-primary">{formatNaira(l.annual_price_naira)} / year</span>
                    </p>
                    {note ? <p className="rounded-xl bg-light-surface-container-low px-3 py-2 font-body text-body-sm text-light-on-surface-variant">{note}</p> : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 border-t border-light-outline-variant/60 pt-3">
                    <button type="button" onClick={() => { setPhoto(0); setViewing(l); }} className="flex-1 rounded-xl border border-light-outline-variant px-3 py-2 font-label text-label-sm text-light-primary hover:bg-light-surface-container-low">View Listing</button>
                    {editLocked ? (
                      <span className="flex-1 cursor-not-allowed rounded-xl bg-light-surface-container-low px-3 py-2 text-center font-label text-label-sm text-light-on-surface-variant opacity-60">Edit Listing</span>
                    ) : (
                      <Link to={`/agent/listings/${l.id}/edit`} className="flex-1 rounded-xl bg-light-surface-container-low px-3 py-2 text-center font-label text-label-sm text-light-primary hover:bg-sky-tint hover:text-light-secondary">Edit Listing</Link>
                    )}
                    {l.display_status === 'published' ? (
                      <ShareButton
                        url={`${window.location.origin}/share/listing/${l.id}`}
                        title={l.title}
                        label="Share"
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-light-outline-variant px-3 py-2 font-label text-label-sm text-light-primary hover:bg-light-surface-container-low"
                      />
                    ) : null}
                    {locked ? (
                      <span className="flex-1 cursor-not-allowed rounded-xl bg-light-error-container/70 px-3 py-2 text-center font-label text-label-sm text-light-on-error-container opacity-50">Request Deletion</span>
                    ) : (
                      <Link to={`/agent/listings/${l.id}/delete`} className="flex-1 rounded-xl bg-light-error-container/70 px-3 py-2 text-center font-label text-label-sm text-light-on-error-container">Request Deletion</Link>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </main>

      {viewing ? (
        <Modal title={viewing.title} onClose={() => setViewing(null)} footer={<button type="button" className={secondaryButton} onClick={() => setViewing(null)}>Close</button>}>
          {viewing.image_keys[photo] && urls[viewing.image_keys[photo]!] ? <img loading="lazy" decoding="async" src={urls[viewing.image_keys[photo]!]} alt="" className="h-48 w-full rounded-xl object-cover" /> : null}
          {viewing.image_keys.length > 1 ? (
            <div className="mt-2 flex gap-2 overflow-x-auto">
              {viewing.image_keys.map((key, i) => urls[key] ? (
                <button key={key} type="button" onClick={() => setPhoto(i)} aria-label={`Photo ${i + 1}`} className={`h-12 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${i === photo ? 'border-electric-blue' : 'border-transparent'}`}>
                  <img loading="lazy" decoding="async" src={urls[key]} alt="" className="h-full w-full object-cover" />
                </button>
              ) : null)}
            </div>
          ) : null}
          <div className="mt-3 flex items-start justify-between gap-3">
            <p className="font-body text-body-sm text-light-on-surface-variant">{viewing.area} · {formatNaira(viewing.annual_price_naira)} / year · Max {viewing.max_capacity}</p>
            <span className={`shrink-0 rounded-full px-3 py-1 font-label text-label-sm ${STATUS_META[viewing.display_status].badge}`}>{STATUS_META[viewing.display_status].label}</span>
          </div>
          <p className="mt-1 font-body text-body-sm text-light-on-surface-variant">{viewing.address}</p>
          <p className="mt-3 whitespace-pre-line font-body text-body-md text-light-on-surface">{viewing.description}</p>
          {viewing.facilities.length > 0 ? <p className="mt-3 font-body text-body-sm text-light-on-surface-variant">Facilities: {viewing.facilities.join(', ')}</p> : null}
        </Modal>
      ) : null}
    </>
  );
}
