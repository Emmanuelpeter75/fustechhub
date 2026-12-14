// apps/platform/src/pages/admin/AdminAgentsPage.tsx (NEW)
import { useCallback, useEffect, useState } from 'react';
import { StateMessage } from '@fustechhub/ui';
import { ConfirmDialog, Modal } from '../../components/Modal';
import { cardClass, formatDate, inputClass, secondaryButton } from '../../lib/ui';
import { fetchAgents, setAgentStatus, type AdminAgent } from '../../services/adminAgents';

type Pending = { kind: 'suspend' | 'reactivate'; agent: AdminAgent };

export default function AdminAgentsPage() {
  const [search, setSearch] = useState('');
  const [agents, setAgents] = useState<AdminAgent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<AdminAgent | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (term: string) => {
    try {
      setAgents(await fetchAgents(term.trim()));
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load agents.');
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void load(search), 300);
    return () => clearTimeout(timer);
  }, [search, load]);

  async function confirm() {
    if (!pending) return;
    setBusy(true);
    setActionError(null);
    try {
      await setAgentStatus(pending.agent.id, pending.kind === 'suspend' ? 'suspended' : 'active');
      setNotice(pending.kind === 'suspend' ? 'Agent suspended. Their listings are hidden.' : 'Agent reactivated. Their listings are visible again.');
      setPending(null);
      await load(search);
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  const label = (a: AdminAgent) => a.agency_name || a.name;

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant" aria-hidden="true">search</span>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, agency or email" aria-label="Search agents" className={`${inputClass} pl-10`} />
      </div>

      {notice ? <p role="status" className="font-body text-body-sm text-success">{notice}</p> : null}
      {error ? <StateMessage icon="error" title="Could not load agents" description={error} actionLabel="Try again" onAction={() => void load(search)} /> : null}
      {!error && agents === null ? <p className="text-sm text-light-on-surface-variant">Loading…</p> : null}
      {agents?.length === 0 ? <StateMessage icon="real_estate_agent" title="No agents found" /> : null}

      {agents?.map((agent) => (
        <article key={agent.id} className={`${cardClass} flex flex-col gap-3`}>
          <button type="button" onClick={() => setDetails(agent)} className="flex flex-col gap-1 text-left">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-label text-label-lg text-light-primary">{label(agent)}</span>
              {agent.status === 'suspended' ? (
                <span className="rounded-full bg-light-error-container px-2 py-0.5 font-label text-label-sm text-light-on-error-container">Suspended</span>
              ) : (
                <span className="rounded-full bg-sky-tint px-2 py-0.5 font-label text-label-sm text-electric-blue">Active</span>
              )}
            </div>
            <p className="break-all font-body text-body-sm text-light-on-surface-variant">{agent.email ?? '—'} · {agent.phone ?? '—'}</p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {agent.listing_count} listing{agent.listing_count === 1 ? '' : 's'} · Joined {formatDate(agent.created_at)}
            </p>
          </button>
          <select
            aria-label={`Actions for ${label(agent)}`}
            value=""
            onChange={(e) => {
              if (e.target.value === 'suspend' || e.target.value === 'reactivate') {
                setActionError(null);
                setNotice(null);
                setPending({ kind: e.target.value, agent });
              }
            }}
            className={inputClass}
          >
            <option value="">Actions</option>
            {agent.status === 'active' ? <option value="suspend">Suspend Account</option> : <option value="reactivate">Reactivate Account</option>}
          </select>
        </article>
      ))}

      {details ? (
        <Modal title="Agent Details" onClose={() => setDetails(null)} footer={<button type="button" className={secondaryButton} onClick={() => setDetails(null)}>Close</button>}>
          <dl className="flex flex-col gap-3">
            {[
              ['Name', details.name],
              ['Agency', details.agency_name],
              ['Email Address', details.email],
              ['Phone', details.phone],
              ['Account Status', details.status === 'active' ? 'Active' : 'Suspended'],
              ['Listings', `${details.listing_count} total · ${details.published_count} published`],
              ['Signed up', formatDate(details.created_at)],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="font-label text-label-md text-light-on-surface-variant">{k}</dt>
                <dd className="break-all font-body text-body-md text-light-primary">{v || '—'}</dd>
              </div>
            ))}
          </dl>
        </Modal>
      ) : null}

      {pending ? (
        <ConfirmDialog
          title={pending.kind === 'suspend' ? 'Suspend agent account?' : 'Reactivate agent account?'}
          message={
            pending.kind === 'suspend'
              ? `${label(pending.agent)} will not be able to sign in, and all of their listings will be hidden from students.`
              : `${label(pending.agent)} will be able to sign in again, and their approved listings will be visible again.`
          }
          confirmLabel={pending.kind === 'suspend' ? 'Suspend' : 'Reactivate'}
          danger={pending.kind === 'suspend'}
          busy={busy}
          error={actionError}
          onConfirm={confirm}
          onCancel={() => setPending(null)}
        />
      ) : null}
    </div>
  );
}
