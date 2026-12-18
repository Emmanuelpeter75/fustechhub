import { useCallback, useState, type ReactNode } from 'react';
import { StateMessage } from '@fustechhub/ui';
import { formatNaira } from '@fustechhub/shared';
import { ConfirmDialog, Modal } from '../../components/Modal';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useSignedUrls } from '../../hooks/useSignedUrls';
import { cardClass, formatDate, primaryButton, secondaryButton } from '../../lib/ui';
import {
  approveListing, deleteListing, fetchAdminListings, fetchChangeRequests, rejectListing,
  reviewChangeRequest, type AdminListing, type ChangeRequest, type ListingSnapshot,
} from '../../services/adminData';

type Tab = 'new' | 'edits' | 'deletions' | 'published';
type Pending =
  | { type: 'reject-listing'; listing: AdminListing }
  | { type: 'reject-request'; request: ChangeRequest }
  | { type: 'approve-delete'; request: ChangeRequest }
  | { type: 'delete-listing'; listing: AdminListing };

const TAB_LABEL: Record<Tab, string> = {
  new: 'New Submissions', edits: 'Edit Requests', deletions: 'Deletion Requests', published: 'Published',
};

async function loadAll() {
  const [listings, requests] = await Promise.all([fetchAdminListings(), fetchChangeRequests()]);
  return { listings, requests };
}

function Field({ label, before, after }: { label: string; before: string; after?: string }) {
  const changed = after !== undefined && after !== before;
  return (
    <div className="flex flex-col gap-0.5">
      <span className="font-label text-label-sm uppercase tracking-wide text-light-on-surface-variant">{label}</span>
      {changed ? (
        <>
          <span className="whitespace-pre-line font-body text-body-sm text-light-on-surface-variant line-through">{before || '—'}</span>
          <span className="whitespace-pre-line font-body text-body-md text-light-primary">{after || '—'}</span>
        </>
      ) : (
        <span className="whitespace-pre-line font-body text-body-md text-light-primary">{before || '—'}</span>
      )}
    </div>
  );
}

function Photos({ keys, urls, label }: { keys: string[]; urls: Record<string, string>; label: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="font-label text-label-sm uppercase tracking-wide text-light-on-surface-variant">{label}</span>
      <div className="flex gap-2 overflow-x-auto">
        {keys.map((k) => (urls[k]
          ? <img loading="lazy" decoding="async" key={k} src={urls[k]} alt="" className="h-20 w-20 shrink-0 rounded-lg object-cover" />
          : <div key={k} className="h-20 w-20 shrink-0 rounded-lg bg-light-surface-container" />))}
      </div>
    </div>
  );
}

function Details({ current, proposed, urls }: { current: ListingSnapshot; proposed?: ListingSnapshot | null; urls: Record<string, string> }) {
  const p = proposed ?? undefined;
  const join = (a: string[]) => [...a].sort().join(', ');
  const photosChanged = !!p && join(p.image_keys) !== join(current.image_keys);
  return (
    <div className="flex flex-col gap-3">
      <Field label="Title" before={current.title} after={p?.title} />
      <Field label="Area" before={current.area} after={p?.area} />
      <Field label="Full address" before={current.address ?? ''} after={p ? p.address ?? '' : undefined} />
      <Field label="Annual rent" before={formatNaira(current.annual_price_naira)} after={p ? formatNaira(p.annual_price_naira) : undefined} />
      <Field label="Max capacity" before={String(current.max_capacity ?? '')} after={p ? String(p.max_capacity ?? '') : undefined} />
      <Field label="Short description" before={current.short_description ?? ''} after={p ? p.short_description ?? '' : undefined} />
      <Field label="Full description" before={current.description ?? ''} after={p ? p.description ?? '' : undefined} />
      <Field label="Facilities" before={join(current.facilities)} after={p ? join(p.facilities) : undefined} />
      <Photos keys={current.image_keys} urls={urls} label={photosChanged ? 'Current photos' : 'Photos'} />
      {photosChanged && p ? <Photos keys={p.image_keys} urls={urls} label="Proposed photos" /> : null}
      <Field label="Video" before={current.video_key ? 'Yes' : 'None'} after={p ? (p.video_key ? 'Yes' : 'None') : undefined} />
    </div>
  );
}

function AgentLine({ name, agency, phone, email }: { name: string | null; agency: string | null; phone: string | null; email: string | null }) {
  return (
    <p className="font-body text-body-sm text-light-on-surface-variant">
      Agent: {name ?? 'Unknown'}{agency ? ` (${agency})` : ''}{phone ? ` · ${phone}` : ''}{email ? ` · ${email}` : ''}
    </p>
  );
}

export default function AdminAccommodationPage() {
  const load = useCallback(loadAll, []);
  const { data, error, isLoading, reload } = useAsyncData(load);
  const [tab, setTab] = useState<Tab>('new');
  const [view, setView] = useState<{ title: string; body: ReactNode } | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const listings = data?.listings ?? [];
  const requests = data?.requests ?? [];

  // Admin may read every key, so sign all of them once.
  const keys = [
    ...listings.flatMap((l) => l.image_keys),
    ...requests.flatMap((r) => [...r.listing.image_keys, ...(r.proposed?.image_keys ?? [])]),
  ];
  const urls = useSignedUrls(keys);

  const newOnes = listings.filter((l) => l.status === 'pending');
  const published = listings.filter((l) => l.status === 'published');
  const edits = requests.filter((r) => r.kind === 'edit');
  const deletions = requests.filter((r) => r.kind === 'delete');
  const counts: Record<Tab, number> = { new: newOnes.length, edits: edits.length, deletions: deletions.length, published: published.length };

  async function run(action: () => Promise<void>, after?: () => void) {
    setBusy(true);
    setActionError(null);
    try {
      await action();
      setPending(null);
      setNote('');
      after?.();
      reload();
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  const cover = (l: { image_keys: string[] }) => (l.image_keys[0] ? urls[l.image_keys[0]] : undefined);

  function Card({ title, area, rent, image, agent, date, tag, children }: {
    title: string; area: string; rent: number; image?: string; date: string; tag?: string;
    agent: ReactNode; children: ReactNode;
  }) {
    return (
      <article className={`${cardClass} flex flex-col gap-3 overflow-hidden`}>
        {image ? <img loading="lazy" decoding="async" src={image} alt="" className="h-36 w-full rounded-xl object-cover" /> : <div className="h-36 w-full rounded-xl bg-light-surface-container" />}
        <div className="flex flex-col gap-0.5">
          {tag ? <span className="self-start rounded-full bg-sky-tint px-2 py-0.5 font-label text-label-sm text-electric-blue">{tag}</span> : null}
          <h3 className="font-label text-label-lg text-light-primary">{title}</h3>
          <p className="font-body text-body-sm text-light-on-surface-variant">{area}</p>
          <p className="font-label text-label-lg text-electric-blue">{formatNaira(rent)} / year</p>
          {agent}
          <p className="font-body text-body-sm text-light-on-surface-variant">{formatDate(date)}</p>
        </div>
        <div className="flex flex-wrap gap-2">{children}</div>
      </article>
    );
  }

  const asSnapshot = (l: AdminListing): ListingSnapshot => ({
    title: l.title, area: l.area, address: l.address, annual_price_naira: l.annual_price_naira,
    max_capacity: l.max_capacity, short_description: l.short_description, description: l.description,
    facilities: l.facilities ?? [], image_keys: l.image_keys ?? [], video_key: l.video_key,
  });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist">
        {(Object.keys(TAB_LABEL) as Tab[]).map((t) => (
          <button
            key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`shrink-0 rounded-full px-4 py-2 font-label text-label-md ${tab === t ? 'bg-electric-blue text-white' : 'bg-light-surface-container text-light-primary'}`}
          >
            {TAB_LABEL[t]}{counts[t] ? ` (${counts[t]})` : ''}
          </button>
        ))}
      </div>

      {isLoading ? <p className="text-sm text-light-on-surface-variant">Loading…</p> : null}
      {error ? <StateMessage icon="error" title="Could not load listings" description={error} actionLabel="Try again" onAction={reload} /> : null}

      {data && tab === 'new' ? (
        <section className="flex flex-col gap-3">
          {newOnes.length === 0 ? <StateMessage icon="inbox" title="No new submissions" /> : null}
          {newOnes.map((l) => (
            <Card key={l.id} title={l.title} area={l.area} rent={l.annual_price_naira} image={cover(l)} date={l.created_at}
              agent={<AgentLine name={l.agent_name} agency={l.agent_agency} phone={l.agent_phone} email={l.agent_email} />}>
              <button type="button" className={`${secondaryButton} flex-1`} onClick={() => setView({ title: l.title, body: <Details current={asSnapshot(l)} urls={urls} /> })}>View</button>
              <button type="button" className={`${primaryButton} flex-1`} disabled={busy} onClick={() => void run(() => approveListing(l.id))}>Approve</button>
              <button type="button" className={`${secondaryButton} flex-1 !text-light-error`} onClick={() => { setActionError(null); setNote(''); setPending({ type: 'reject-listing', listing: l }); }}>Reject</button>
            </Card>
          ))}
        </section>
      ) : null}

      {data && tab === 'edits' ? (
        <section className="flex flex-col gap-3">
          {edits.length === 0 ? <StateMessage icon="inbox" title="No edit requests" /> : null}
          {edits.map((r) => (
            <Card key={r.id} title={r.proposed?.title ?? r.listing.title} area={r.proposed?.area ?? r.listing.area}
              rent={r.proposed?.annual_price_naira ?? r.listing.annual_price_naira} image={cover(r.proposed ?? r.listing)} date={r.created_at} tag="Edit request"
              agent={<AgentLine name={r.agent.name} agency={r.agent.agency_name} phone={r.agent.phone} email={r.agent.email} />}>
              <button type="button" className={`${secondaryButton} flex-1`} onClick={() => setView({ title: 'Edit request', body: <Details current={r.listing} proposed={r.proposed} urls={urls} /> })}>Compare</button>
              <button type="button" className={`${primaryButton} flex-1`} disabled={busy} onClick={() => void run(() => reviewChangeRequest(r.id, true, null))}>Approve</button>
              <button type="button" className={`${secondaryButton} flex-1 !text-light-error`} onClick={() => { setActionError(null); setNote(''); setPending({ type: 'reject-request', request: r }); }}>Reject</button>
            </Card>
          ))}
        </section>
      ) : null}

      {data && tab === 'deletions' ? (
        <section className="flex flex-col gap-3">
          {deletions.length === 0 ? <StateMessage icon="inbox" title="No deletion requests" /> : null}
          {deletions.map((r) => (
            <Card key={r.id} title={r.listing.title} area={r.listing.area} rent={r.listing.annual_price_naira} image={cover(r.listing)} date={r.created_at} tag="Deletion request"
              agent={<AgentLine name={r.agent.name} agency={r.agent.agency_name} phone={r.agent.phone} email={r.agent.email} />}>
              <button type="button" className={`${secondaryButton} flex-1`} onClick={() => setView({ title: r.listing.title, body: <Details current={r.listing} urls={urls} /> })}>View</button>
              <button type="button" className={`${primaryButton} flex-1 !bg-light-error`} onClick={() => { setActionError(null); setPending({ type: 'approve-delete', request: r }); }}>Approve deletion</button>
              <button type="button" className={`${secondaryButton} flex-1`} onClick={() => { setActionError(null); setNote(''); setPending({ type: 'reject-request', request: r }); }}>Keep listing</button>
            </Card>
          ))}
        </section>
      ) : null}

      {data && tab === 'published' ? (
        <section className="flex flex-col gap-3">
          {published.length === 0 ? <StateMessage icon="apartment" title="No published listings" /> : null}
          {published.map((l) => (
            <Card key={l.id} title={l.title} area={l.area} rent={l.annual_price_naira} image={cover(l)} date={l.created_at}
              agent={<AgentLine name={l.agent_name} agency={l.agent_agency} phone={l.agent_phone} email={l.agent_email} />}>
              <button type="button" className={`${secondaryButton} flex-1`} onClick={() => setView({ title: l.title, body: <Details current={asSnapshot(l)} urls={urls} /> })}>View</button>
              <button type="button" className={`${secondaryButton} flex-1 !text-light-error`} onClick={() => { setActionError(null); setPending({ type: 'delete-listing', listing: l }); }}>Delete Listing</button>
            </Card>
          ))}
        </section>
      ) : null}

      {actionError && !pending ? <p role="alert" className="font-body text-body-sm text-light-error">{actionError}</p> : null}

      {view ? (
        <Modal title={view.title} onClose={() => setView(null)} footer={<button type="button" className={secondaryButton} onClick={() => setView(null)}>Close</button>}>
          {view.body}
        </Modal>
      ) : null}

      {pending && (pending.type === 'reject-listing' || pending.type === 'reject-request') ? (
        <Modal
          title={pending.type === 'reject-request' && pending.request.kind === 'delete' ? 'Keep this listing?' : 'Reject with a reason'}
          onClose={busy ? () => undefined : () => setPending(null)}
          footer={
            <>
              <button type="button" className={secondaryButton} disabled={busy} onClick={() => setPending(null)}>Cancel</button>
              <button type="button" className={primaryButton} disabled={busy || note.trim().length < 3}
                onClick={() => void run(() => pending.type === 'reject-listing'
                  ? rejectListing(pending.listing.id, note.trim())
                  : reviewChangeRequest(pending.request.id, false, note.trim()))}>
                {busy ? 'Please wait…' : 'Send decision'}
              </button>
            </>
          }
        >
          <p className="mb-2 font-body text-body-sm text-light-on-surface-variant">The agent will see this note. Tell them what to fix.</p>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} maxLength={500} aria-label="Reason"
            className="w-full rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-3 font-body text-body-md focus:border-electric-blue focus:outline-none" />
          {actionError ? <p role="alert" className="mt-2 font-body text-body-sm text-light-error">{actionError}</p> : null}
        </Modal>
      ) : null}

      {pending?.type === 'approve-delete' ? (
        <ConfirmDialog title="Approve deletion?" message={`"${pending.request.listing.title}" will be removed from FUSTECHHub.`} confirmLabel="Remove listing" danger busy={busy} error={actionError}
          onConfirm={() => void run(() => reviewChangeRequest(pending.request.id, true, null))} onCancel={() => setPending(null)} />
      ) : null}

      {pending?.type === 'delete-listing' ? (
        <ConfirmDialog title="Delete listing?" message={`"${pending.listing.title}" will be removed from FUSTECHHub.`} confirmLabel="Delete" danger busy={busy} error={actionError}
          onConfirm={() => void run(() => deleteListing(pending.listing.id))} onCancel={() => setPending(null)} />
      ) : null}
    </div>
  );
}
