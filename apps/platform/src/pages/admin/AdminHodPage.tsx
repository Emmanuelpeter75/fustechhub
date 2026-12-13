import { useState } from 'react';
import { StateMessage } from '@fustechhub/ui';
import { ConfirmDialog, Modal } from '../../components/Modal';
import { PersonAvatar } from '../../components/PersonAvatar';
import { FACULTY_DEPARTMENTS } from '../../constants/academic';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useSignedUrls } from '../../hooks/useSignedUrls';
import { cardClass, errorClass, formatDate, inputClass, labelClass, primaryButton, secondaryButton } from '../../lib/ui';
import { fetchHods, inviteHod, revokeHod, updateHodAssignment, type AdminHod } from '../../services/adminData';

const STATUS_LABEL = { accepted: 'Accepted', pending: 'Pending', expired: 'Expired' } as const;
const STATUS_STYLE = {
  accepted: 'bg-sky-tint text-electric-blue',
  pending: 'bg-light-surface-container text-light-on-surface-variant',
  expired: 'bg-light-error-container text-light-on-error-container',
} as const;

const load = fetchHods;

export default function AdminHodPage() {
  const { data, error, isLoading, reload } = useAsyncData(load);
  const [details, setDetails] = useState<AdminHod | null>(null);
  const [editing, setEditing] = useState<AdminHod | null>(null);
  const [revoking, setRevoking] = useState<AdminHod | null>(null);
  const [faculty, setFaculty] = useState('');
  const [department, setDepartment] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const avatars = useSignedUrls((data ?? []).map((h) => h.avatar_url));

  function startEdit(hod: AdminHod) {
    const fac = hod.faculty && FACULTY_DEPARTMENTS[hod.faculty] ? hod.faculty : Object.keys(FACULTY_DEPARTMENTS)[0]!;
    setFaculty(fac);
    setDepartment(hod.department && FACULTY_DEPARTMENTS[fac]!.includes(hod.department) ? hod.department : FACULTY_DEPARTMENTS[fac]![0]!);
    setActionError(null);
    setEditing(hod);
  }

  async function run(action: () => Promise<void>, done: () => void, message?: string) {
    setBusy(true);
    setActionError(null);
    try {
      await action();
      done();
      if (message) setNotice(message);
      reload();
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {notice ? <p role="status" className="font-body text-body-sm text-success">{notice}</p> : null}
      {actionError && !editing && !revoking ? <p role="alert" className={errorClass}>{actionError}</p> : null}
      {isLoading ? <p className="text-sm text-light-on-surface-variant">Loading…</p> : null}
      {error ? <StateMessage icon="error" title="Could not load HODs" description={error} actionLabel="Try again" onAction={reload} /> : null}
      {data?.length === 0 ? <StateMessage icon="school" title="No HODs yet" description="Use Make HOD on the Student Management page." /> : null}

      {data?.map((hod) => (
        <article key={hod.appointment_id} className={`${cardClass} flex flex-col gap-3`}>
          <button type="button" onClick={() => setDetails(hod)} className="flex items-center gap-3 text-left">
            <PersonAvatar name={hod.full_name} url={hod.avatar_url ? avatars[hod.avatar_url] : null} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-label text-label-lg text-light-primary">{hod.full_name}</span>
                <span className={`rounded-full px-2 py-0.5 font-label text-label-sm ${STATUS_STYLE[hod.status]}`}>{STATUS_LABEL[hod.status]}</span>
              </div>
              <p className="truncate font-body text-body-sm text-light-on-surface-variant">{[hod.faculty, hod.department].filter(Boolean).join(' · ')}</p>
            </div>
          </button>
          <div className="flex flex-wrap gap-2">
            {hod.status === 'expired' ? (
              <button type="button" className={`${primaryButton} flex-1`} disabled={busy} onClick={() => void run(() => inviteHod(hod.student_id), () => undefined, `New invitation sent to ${hod.full_name}.`)}>Send new invitation</button>
            ) : null}
            <button type="button" className={`${secondaryButton} flex-1`} onClick={() => startEdit(hod)}>Change Dept</button>
            <button type="button" className={`${secondaryButton} flex-1 !text-light-error`} onClick={() => { setActionError(null); setRevoking(hod); }}>Revoke HOD</button>
          </div>
        </article>
      ))}

      {details ? (
        <Modal title="HOD Details" onClose={() => setDetails(null)} footer={<button type="button" className={secondaryButton} onClick={() => setDetails(null)}>Close</button>}>
          <dl className="flex flex-col gap-3">
            {[
              ['Name', details.full_name], ['Username', details.username ? `@${details.username}` : ''], ['Level', details.level],
              ['Faculty', details.faculty], ['Department', details.department], ['Status', STATUS_LABEL[details.status]],
              ['Invited', formatDate(details.invited_at)],
              ...(details.status !== 'accepted' && details.expires_at ? [['Invitation expires', formatDate(details.expires_at)]] : []),
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="font-label text-label-md text-light-on-surface-variant">{label}</dt>
                <dd className="font-body text-body-md text-light-primary">{value || '—'}</dd>
              </div>
            ))}
          </dl>
        </Modal>
      ) : null}

      {editing ? (
        <Modal
          title="Change Faculty & Dept"
          onClose={() => setEditing(null)}
          footer={
            <>
              <button type="button" className={secondaryButton} onClick={() => setEditing(null)} disabled={busy}>Cancel</button>
              <button type="button" className={primaryButton} disabled={busy} onClick={() => void run(() => updateHodAssignment(editing.appointment_id, faculty, department), () => setEditing(null), 'Assignment updated.')}>Save</button>
            </>
          }
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="hod-faculty" className={labelClass}>Faculty</label>
              <select id="hod-faculty" value={faculty} onChange={(e) => { setFaculty(e.target.value); setDepartment(FACULTY_DEPARTMENTS[e.target.value]![0]!); }} className={inputClass}>
                {Object.keys(FACULTY_DEPARTMENTS).map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="hod-department" className={labelClass}>Department</label>
              <select id="hod-department" value={department} onChange={(e) => setDepartment(e.target.value)} className={inputClass}>
                {(FACULTY_DEPARTMENTS[faculty] ?? []).map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            {actionError ? <p role="alert" className={errorClass}>{actionError}</p> : null}
          </div>
        </Modal>
      ) : null}

      {revoking ? (
        <ConfirmDialog title="Revoke HOD access?" message="This removes HOD privileges only. The student's account will remain active." confirmLabel="Revoke" danger busy={busy} error={actionError} onConfirm={() => void run(() => revokeHod(revoking.appointment_id), () => setRevoking(null), 'HOD access revoked.')} onCancel={() => setRevoking(null)} />
      ) : null}
    </div>
  );
}
