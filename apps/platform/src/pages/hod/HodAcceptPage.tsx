import { useCallback, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { FACULTY_DEPARTMENTS } from '../../constants/academic';
import { useAsyncData } from '../../hooks/useAsyncData';
import { cardClass, errorClass, inputClass, labelClass, primaryButton } from '../../lib/ui';
import { acceptHodInvitation, fetchHodInvitation } from '../../services/hod';

export default function HodAcceptPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();

  const loader = useCallback(() => fetchHodInvitation(token), [token]);
  const { data, error, isLoading } = useAsyncData(loader);

  const faculties = Object.keys(FACULTY_DEPARTMENTS);
  const [faculty, setFaculty] = useState(faculties[0]!);
  const [department, setDepartment] = useState(FACULTY_DEPARTMENTS[faculties[0]!]![0]!);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  async function accept() {
    setBusy(true);
    setSubmitError(null);
    try {
      await acceptHodInvitation(token, faculty, department);
      navigate('/hod', { replace: true });
    } catch (caught) {
      setSubmitError(caught instanceof Error ? caught.message : 'Could not accept the invitation.');
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto flex w-full max-w-md flex-col gap-4">
      <h1 className="font-headline text-headline-lg-mobile text-light-primary">HOD Invitation</h1>
      {isLoading ? <p className="text-sm text-light-on-surface-variant">Checking your invitation…</p> : null}
      {error || (!isLoading && !data) ? (
        <div className={`${cardClass} flex flex-col gap-3`}>
          <p role="alert" className={errorClass}>{error ?? 'This invitation is invalid or has expired.'}</p>
          <Link to="/" className="font-label text-label-lg text-electric-blue hover:underline">Back to Home</Link>
        </div>
      ) : null}

      {data ? (
        <div className={`${cardClass} flex flex-col gap-4`}>
          <div>
            <p className="font-headline text-title-md text-light-primary">{data.student_name}</p>
            <p className="font-body text-body-sm text-light-on-surface-variant">{data.level}</p>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">Choose your faculty and department to accept the HOD role.</p>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="accept-faculty" className={labelClass}>Faculty</label>
            <select id="accept-faculty" value={faculty} onChange={(e) => { setFaculty(e.target.value); setDepartment(FACULTY_DEPARTMENTS[e.target.value]![0]!); }} className={inputClass}>
              {faculties.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="accept-department" className={labelClass}>Department</label>
            <select id="accept-department" value={department} onChange={(e) => setDepartment(e.target.value)} className={inputClass}>
              {FACULTY_DEPARTMENTS[faculty]!.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          {submitError ? <p role="alert" className={errorClass}>{submitError}</p> : null}
          <button type="button" className={primaryButton} disabled={busy} onClick={accept}>{busy ? 'Accepting…' : 'Accept Invitation'}</button>
        </div>
      ) : null}
    </section>
  );
}
