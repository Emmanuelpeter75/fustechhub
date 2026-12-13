import { useCallback, useEffect, useState } from 'react';
import { StateMessage } from '@fustechhub/ui';
import { ConfirmDialog, Modal } from '../../components/Modal';
import { PersonAvatar } from '../../components/PersonAvatar';
import { useSignedUrls } from '../../hooks/useSignedUrls';
import { cardClass, inputClass, secondaryButton } from '../../lib/ui';
import { fetchStudents, inviteHod, setStudentStatus, type AdminStudent } from '../../services/adminData';

type Pending = { kind: 'hod' | 'suspend' | 'reactivate'; student: AdminStudent };

const CONFIRM = {
  hod: (s: AdminStudent) => ({
    title: 'Invite as HOD?',
    message: `An invitation will be emailed to ${s.full_name}'s registered address. The appointment becomes active only after they accept.`,
    label: 'Send invitation', danger: false,
  }),
  suspend: (s: AdminStudent) => ({
    title: 'Suspend student account?',
    message: `${s.full_name} cannot use FUSTECHHub while suspended and will see the Account Suspended page on login.`,
    label: 'Suspend', danger: true,
  }),
  reactivate: (s: AdminStudent) => ({
    title: 'Reactivate account?',
    message: `${s.full_name} will be able to use FUSTECHHub again.`,
    label: 'Reactivate', danger: false,
  }),
};

export default function AdminStudentsPage() {
  const [search, setSearch] = useState('');
  const [students, setStudents] = useState<AdminStudent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<AdminStudent | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (term: string) => {
    try {
      setStudents(await fetchStudents(term.trim()));
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load students.');
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void load(search), 300);
    return () => clearTimeout(timer);
  }, [search, load]);

  const avatars = useSignedUrls((students ?? []).map((s) => s.avatar_url));

  async function confirm() {
    if (!pending) return;
    setBusy(true);
    setActionError(null);
    try {
      if (pending.kind === 'hod') await inviteHod(pending.student.id);
      else await setStudentStatus(pending.student.id, pending.kind === 'suspend' ? 'suspended' : 'active');
      setNotice(pending.kind === 'hod' ? `Invitation sent to ${pending.student.full_name}.` : 'Student updated.');
      setPending(null);
      await load(search);
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  function onAction(student: AdminStudent, value: string) {
    if (value === 'hod' || value === 'suspend' || value === 'reactivate') {
      setActionError(null);
      setNotice(null);
      setPending({ kind: value, student });
    }
  }

  const copy = pending ? CONFIRM[pending.kind](pending.student) : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant" aria-hidden="true">search</span>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, username, email or department" aria-label="Search students" className={`${inputClass} pl-10`} />
      </div>

      {notice ? <p role="status" className="font-body text-body-sm text-success">{notice}</p> : null}
      {error ? <StateMessage icon="error" title="Could not load students" description={error} actionLabel="Try again" onAction={() => void load(search)} /> : null}
      {!error && students === null ? <p className="text-sm text-light-on-surface-variant">Loading…</p> : null}
      {students?.length === 0 ? <StateMessage icon="groups" title="No students found" /> : null}

      {students?.map((student) => (
        <article key={student.id} className={`${cardClass} flex flex-col gap-3`}>
          <button type="button" onClick={() => setDetails(student)} className="flex items-center gap-3 text-left">
            <PersonAvatar name={student.full_name} url={student.avatar_url ? avatars[student.avatar_url] : null} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-label text-label-lg text-light-primary">{student.full_name}</span>
                {student.is_hod ? <span className="rounded-full bg-sky-tint px-2 py-0.5 font-label text-label-sm text-electric-blue">HOD</span> : null}
                {student.status === 'suspended' ? <span className="rounded-full bg-light-error-container px-2 py-0.5 font-label text-label-sm text-light-on-error-container">Suspended</span> : null}
              </div>
              <p className="truncate font-body text-body-sm text-light-on-surface-variant">
                @{student.username} · {student.faculty} · {student.level}
              </p>
            </div>
          </button>
          <select
            aria-label={`Actions for ${student.full_name}`}
            value=""
            onChange={(e) => onAction(student, e.target.value)}
            className={inputClass}
          >
            <option value="">Actions</option>
            {!student.is_hod ? <option value="hod">Make HOD</option> : null}
            {student.status === 'active' ? <option value="suspend">Suspend Account</option> : <option value="reactivate">Reactivate Account</option>}
          </select>
        </article>
      ))}

      {details ? (
        <Modal title="Student Details" onClose={() => setDetails(null)} footer={<button type="button" className={secondaryButton} onClick={() => setDetails(null)}>Close</button>}>
          <div className="flex flex-col items-center gap-2 pb-4 text-center">
            <PersonAvatar name={details.full_name} url={details.avatar_url ? avatars[details.avatar_url] : null} size={72} />
            <p className="font-headline text-title-md text-light-primary">{details.full_name}</p>
            <p className="font-body text-body-sm text-light-on-surface-variant">@{details.username}</p>
          </div>
          <dl className="flex flex-col gap-3">
            {[
              ['Email Address', details.email],
              ['Faculty', details.faculty],
              ['Department', details.department],
              ['Academic Level', details.level],
              ['Account Status', details.status === 'active' ? 'Active' : 'Suspended'],
              ['HOD Status', details.is_hod ? `HOD — ${details.hod_department ?? ''}` : 'Not an HOD'],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="font-label text-label-md text-light-on-surface-variant">{label}</dt>
                <dd className="font-body text-body-md text-light-primary">{value || '—'}</dd>
              </div>
            ))}
          </dl>
        </Modal>
      ) : null}

      {pending && copy ? (
        <ConfirmDialog title={copy.title} message={copy.message} confirmLabel={copy.label} danger={copy.danger} busy={busy} error={actionError} onConfirm={confirm} onCancel={() => setPending(null)} />
      ) : null}
    </div>
  );
}
