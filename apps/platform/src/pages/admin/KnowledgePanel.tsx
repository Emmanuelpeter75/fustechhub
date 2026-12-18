// apps/platform/src/pages/admin/KnowledgePanel.tsx (NEW)
// The admin knowledge base: text the admin writes that Campusly can use straight away.
import { useCallback, useEffect, useState } from 'react';
import { ConfirmDialog } from '../../components/Modal';
import { cardClass, errorClass, inputClass, primaryButton, secondaryButton } from '../../lib/ui';
import { callFunction } from '../../services/adminFunction';

interface Entry { id: string; title: string; text: string; status: string; error: string | null; updated: string }

export function KnowledgePanel() {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [deleting, setDeleting] = useState<Entry | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await callFunction<{ entries: Entry[] }>('campusly-ingest', { action: 'list_knowledge' });
      setEntries(result.entries);
    } catch (error) {
      setEntries([]);
      setMessage({ ok: false, text: (error as Error).message });
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function reset() {
    setEditingId(null);
    setTitle('');
    setText('');
  }

  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      await callFunction('campusly-ingest', { action: 'save_knowledge', id: editingId ?? undefined, title, text });
      setMessage({ ok: true, text: 'Saved. Campusly can use this now.' });
      reset();
      await load();
    } catch (error) {
      setMessage({ ok: false, text: (error as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!deleting) return;
    setBusy(true);
    try {
      await callFunction('campusly-ingest', { action: 'delete_knowledge', id: deleting.id });
      setDeleting(null);
      if (editingId === deleting.id) reset();
      await load();
    } catch (error) {
      setMessage({ ok: false, text: (error as Error).message });
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`${cardClass} flex flex-col gap-4`}>
      <div>
        <h2 className="font-headline text-title-md text-light-primary">Knowledge you add</h2>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Write facts Campusly should know: admissions steps, resumption dates, fees, hostel advice, how to use FUSTECHHub. Only add information you have confirmed. Students never see this text directly. Campusly uses it to answer.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="kb-title" className="font-label text-label-md text-light-primary">Title</label>
        <input id="kb-title" className={inputClass} maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Resumption date for 2026/2027" />
        <label htmlFor="kb-text" className="font-label text-label-md text-light-primary">Information</label>
        <textarea id="kb-text" rows={7} maxLength={30000} className={inputClass} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write the facts in plain sentences. Include dates and where the information came from." />
        <span className="font-body text-body-sm text-light-on-surface-variant">{text.length}/30000</span>
        {message ? <p role="status" className={message.ok ? 'font-body text-body-sm text-success' : errorClass}>{message.text}</p> : null}
        <div className="flex gap-2">
          <button type="button" className={primaryButton} disabled={busy || title.trim().length < 3 || text.trim().length < 20} onClick={() => void save()}>
            {busy ? 'Saving…' : editingId ? 'Save changes' : 'Add knowledge'}
          </button>
          {editingId ? <button type="button" className={secondaryButton} onClick={reset}>Cancel</button> : null}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="font-label text-label-md text-light-primary">Saved entries {entries ? `(${entries.length})` : ''}</span>
        {entries === null ? <span className="font-body text-body-sm text-light-on-surface-variant">Loading…</span> : null}
        {entries?.length === 0 ? <span className="font-body text-body-sm text-light-on-surface-variant">Nothing added yet.</span> : null}
        {entries?.map((e) => (
          <div key={e.id} className="flex flex-col gap-1 rounded-xl border border-light-outline-variant p-3">
            <span className="font-label text-label-lg text-light-primary">{e.title}</span>
            <span className="line-clamp-2 font-body text-body-sm text-light-on-surface-variant">{e.text}</span>
            {e.status !== 'ready' ? <span className="font-body text-body-sm text-light-error">Not ready{e.error ? `: ${e.error}` : ''}. Save it again.</span> : null}
            <div className="flex gap-2 pt-1">
              <button type="button" className={secondaryButton} onClick={() => { setEditingId(e.id); setTitle(e.title); setText(e.text); setMessage(null); window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); }}>Edit</button>
              <button type="button" className={secondaryButton} onClick={() => setDeleting(e)}>Delete</button>
            </div>
          </div>
        ))}
      </div>

      {deleting ? (
        <ConfirmDialog title="Delete this knowledge?" message={`Campusly will stop using "${deleting.title}".`} confirmLabel="Delete" danger busy={busy} error={null} onConfirm={remove} onCancel={() => setDeleting(null)} />
      ) : null}
    </section>
  );
}
