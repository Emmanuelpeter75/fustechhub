import { useCallback, useState } from 'react';
import { StateMessage } from '@fustechhub/ui';
import { ConfirmDialog } from '../../components/Modal';
import { UpdateEditor } from '../../components/updates/UpdateEditor';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useHodAccess } from '../../hooks/useHodAccess';
import { useSession } from '../../hooks/useSession';
import { useSignedUrls } from '../../hooks/useSignedUrls';
import { previewText } from '../../lib/richText';
import { cardClass, formatDate, primaryButton, secondaryButton } from '../../lib/ui';
import { deleteUpdate, fetchUpdates, type UpdateItem } from '../../services/updates';

export default function HodDashboardPage() {
  const { session } = useSession();
  const { department } = useHodAccess();
  const userId = session?.user.id ?? '';

  const loader = useCallback(() => fetchUpdates(userId), [userId]);
  const { data, error, isLoading, reload } = useAsyncData(loader);
  const covers = useSignedUrls((data ?? []).map((u) => u.cover_image_key));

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
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-headline text-headline-lg-mobile text-light-primary">HOD Management</h1>
          {department ? <span className="rounded-full bg-sky-tint px-3 py-1 font-label text-label-md text-electric-blue">{department}</span> : null}
        </div>
        <p className="font-body text-body-md text-light-on-surface-variant">Create and manage your departmental updates.</p>
      </header>

      <button type="button" className={`${primaryButton} w-full`} onClick={() => setEditing('new')}>+ Create Update</button>

      <h2 className="font-headline text-title-md text-light-primary">My Updates</h2>
      {isLoading ? <p className="text-sm text-light-on-surface-variant">Loading…</p> : null}
      {error ? <StateMessage icon="error" title="Could not load your updates" description={error} actionLabel="Try again" onAction={reload} /> : null}
      {data?.length === 0 ? <StateMessage icon="campaign" title="No updates yet" description="Updates you publish will appear here." /> : null}

      {data?.map((item) => (
        <article key={item.id} className={`${cardClass} flex flex-col gap-3 overflow-hidden`}>
          {item.cover_image_key && covers[item.cover_image_key] ? <img loading="lazy" decoding="async" src={covers[item.cover_image_key]} alt="" className="h-40 w-full rounded-xl object-cover" /> : null}
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-sky-tint px-2 py-0.5 font-label text-label-sm text-electric-blue">HOD</span>
            <span className="inline-flex items-center gap-1 font-label text-label-sm tabular-nums text-light-on-surface-variant" aria-label={`${item.view_count ?? 0} views`}>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">visibility</span>
              {(item.view_count ?? 0).toLocaleString('en-US')}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">{formatDate(item.created_at)}</span>
          </div>
          <h3 className="font-headline text-title-md text-light-primary">{item.title}</h3>
          <p className="font-body text-body-md text-light-on-surface-variant">{previewText(item.body, 180)}</p>
          <div className="flex gap-2">
            <button type="button" className={`${secondaryButton} flex-1`} onClick={() => setEditing(item)}>Edit</button>
            <button type="button" className={`${secondaryButton} flex-1 !text-light-error`} onClick={() => { setDeleteError(null); setDeleting(item); }}>Delete</button>
          </div>
        </article>
      ))}

      {editing ? (
        <UpdateEditor mode="hod" initial={editing === 'new' ? undefined : editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />
      ) : null}
      {deleting ? (
        <ConfirmDialog title="Delete update?" message="This update will be removed from the Updates page for everyone." confirmLabel="Delete" danger busy={busy} error={deleteError} onConfirm={confirmDelete} onCancel={() => setDeleting(null)} />
      ) : null}
    </section>
  );
}
