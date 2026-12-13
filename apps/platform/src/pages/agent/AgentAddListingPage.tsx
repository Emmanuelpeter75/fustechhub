import { useState } from 'react';
import { Link } from 'react-router-dom';
import { submitListing } from '../../services/agent';
import { AgentPageHeader } from './AgentLayout';
import ListingForm from './ListingForm';

export default function AgentAddListingPage() {
  const [done, setDone] = useState(false);
  const [formKey, setFormKey] = useState(0);

  return (
    <>
      <AgentPageHeader
        title="Add New Listing"
        subtitle="New listings are reviewed by Admin before they appear publicly"
        action={<Link to="/agent/listings" className="shrink-0 rounded-xl border border-light-outline-variant px-4 py-2 font-label text-label-md text-light-primary hover:bg-light-surface-container-low">Back</Link>}
      />
      <main className="flex w-full max-w-4xl flex-1 flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <div className="flex items-start gap-3 rounded-2xl border border-light-outline-variant bg-sky-tint/70 p-4">
          <span className="material-symbols-outlined mt-0.5 shrink-0 text-[20px] text-electric-blue" aria-hidden="true">info</span>
          <p className="font-body text-body-sm text-light-on-surface text-pretty">
            Your listing will be marked <strong>Pending Approval</strong> and will not be visible to students until an Admin approves it.
          </p>
        </div>
        {done ? (
          <section className="flex flex-col items-center gap-4 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-light-secondary-container text-light-on-secondary-container">
              <span className="material-symbols-outlined text-[30px]" aria-hidden="true">task_alt</span>
            </div>
            <h2 className="font-headline text-headline-sm text-light-primary">Listing Submitted for Approval</h2>
            <p className="max-w-md font-body text-body-md text-light-on-surface-variant text-pretty">
              Your property listing has been submitted and is currently <span className="font-label text-electric-blue">Pending Approval</span>. It will only become publicly visible to students after Admin approval.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link to="/agent/listings" className="rounded-xl bg-electric-blue px-5 py-2.5 font-label text-label-lg text-light-on-primary">View My Listings</Link>
              <button type="button" onClick={() => { setDone(false); setFormKey((k) => k + 1); }} className="rounded-xl bg-light-surface-container-low px-5 py-2.5 font-label text-label-lg text-light-primary">Submit Another</button>
            </div>
          </section>
        ) : (
          <ListingForm
            key={formKey}
            submitLabel="Submit for Approval"
            cancelTo="/agent/listings"
            onSubmit={async (fields) => {
              await submitListing(fields);
              setDone(true);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}
      </main>
    </>
  );
}