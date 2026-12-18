import { useState } from 'react';
import { StateMessage } from '@fustechhub/ui';
import { ConfirmDialog } from '../../components/Modal';
import { UpdateEditor } from '../../components/updates/UpdateEditor';
import { useAsyncData } from '../../hooks/useAsyncData';
import { cardClass, formatDate, inputClass, primaryButton } from '../../lib/ui';
import { deleteUpdate, fetchUpdates, PUBLISHER_LABEL, setUpdatePinned, type UpdateItem } from '../../services/updates';

const loadAll = () => fetchUpdates();

export default function AdminUpdatesPage() {
  const { data, error, isLoading, reload } = useAsyncData(loadAll);
  const [editing, setEditing] = useState<UpdateItem | 'new' | null>(null);
  const [deleting, setDeleting] = useState<UpdateItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    setDeleteError(null);
    try {
      await deleteUpdate(deleting.id);
      setDeleting(null);
      reload();
    } catch (caught) {
      setDeleteError(caught instanceof Error ? caught.message : 'Could not delete the update.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="font-headline text-title-md text-light-primary">All Updates</h2>
        <button type="button" className={primaryButton} onClick={() => setEditing('new')}>+ Create</button>
      </div>

      {isLoading ? <p className="text-sm text-light-on-surface-variant">Loading…</p> : null}
      {error ? <StateMessage icon="error" title="Could not load updates" description={error} actionLabel="Try again" onAction={reload} /> : null}
      {data?.length === 0 ? <StateMessage icon="campaign" title="No updates yet" description="Create the first update." /> : null}

      {data?.map((item) => (
        <article key={item.id} className={`${cardClass} flex flex-col gap-3`}>
          <div>
            <h3 className="flex items-center gap-1.5 font-label text-label-lg text-light-primary">
              {item.is_pinned ? <span className="material-symbols-outlined text-[16px] text-electric-blue" aria-label="Pinned">push_pin</span> : null}
              {item.title}
            </h3>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              <span className="rounded-full bg-sky-tint px-2 py-0.5 font-label text-label-sm text-electric-blue">{PUBLISHER_LABEL[item.publisher_role]}</span>
              {' '}{item.publisher_name}{item.publisher_department ? ` · ${item.publisher_department}` : ''} · {formatDate(item.created_at)}
            </p>
            <p className="mt-1 inline-flex items-center gap-1 font-label text-label-sm tabular-nums text-light-on-surface-variant" aria-label={`${item.view_count ?? 0} views`}>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">visibility</span>
              {(item.view_count ?? 0).toLocaleString('en-US')} {item.view_count === 1 ? 'view' : 'views'}
            </p>
          </div>
          <select
            aria-label={`Actions for ${item.title}`}
            value=""
            onChange={(e) => {
              if (e.target.value === 'edit') setEditing(item);
              if (e.target.value === 'delete') { setDeleteError(null); setDeleting(item); }
              if (e.target.value === 'pin') {
                setUpdatePinned(item.id, !item.is_pinned).then(reload).catch((c) => window.alert(c instanceof Error ? c.message : 'Could not change the pin.'));
              }
            }}
            className={inputClass}
          >
            <option value="">Actions</option>
            <option value="pin">{item.is_pinned ? 'Unpin update' : 'Pin to top of Updates'}</option>
            <option value="edit">Edit</option>
            <option value="delete">Delete</option>
          </select>
        </article>
      ))}

      {editing ? (
        <UpdateEditor
          mode="admin"
          initial={editing === 'new' ? undefined : editing}
          onCancel={() => setEditing(null)}
          onSaved={() => { setEditing(null); reload(); }}
        />
      ) : null}

      {deleting ? (
        <ConfirmDialog title="Delete update?" message="This update will be removed from the Updates page for everyone." confirmLabel="Delete" danger busy={busy} error={deleteError} onConfirm={confirmDelete} onCancel={() => setDeleting(null)} />
      ) : null}
    </div>
  );
}
