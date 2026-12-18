import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { StateMessage } from '@fustechhub/ui';
import { formatNaira } from '@fustechhub/shared';
import { SafetyNotice } from '../../components/accommodation/SafetyNotice';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useSignedUrls } from '../../hooks/useSignedUrls';
import { AREAS, BUDGETS, FACILITIES, capacityLabel, matchesBudget } from '../../lib/accommodation';
import { fetchPublicListings } from '../../services/accommodation';
import { Modal } from '../../components/Modal';

const select =
  'shrink-0 rounded-full border border-light-outline-variant bg-light-surface-container-lowest py-2 pl-3.5 pr-8 font-label text-label-md text-light-primary focus:border-electric-blue focus:outline-none focus:ring-2 focus:ring-electric-blue/20';

export default function AccommodationPage() {
  const { data, error, isLoading, reload } = useAsyncData(fetchPublicListings);
  const [capacity, setCapacity] = useState('');
  const [budget, setBudget] = useState('');
  const [area, setArea] = useState('');
  const [facilities, setFacilities] = useState<string[]>([]);
  const [sheet, setSheet] = useState(false);

  const listings = data ?? [];
  const urls = useSignedUrls(listings.map((l) => l.image_keys[0]));
  const areas = useMemo(() => [...new Set([...AREAS, ...listings.map((l) => l.area)])], [listings]);

  const filtered = listings.filter((l) => {
    if (capacity && l.max_capacity !== Number(capacity)) return false;
    if (!matchesBudget(l.annual_price_naira, budget)) return false;
    if (area && l.area !== area) return false;
    return facilities.every((f) => l.facilities.includes(f));
  });

  const activeFilters = (capacity ? 1 : 0) + (budget ? 1 : 0) + (area ? 1 : 0) + facilities.length;
  function clear() { setCapacity(''); setBudget(''); setArea(''); setFacilities([]); }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-1 pb-28 pt-1 md:px-6 md:pb-12 md:pt-3">
      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <h1 className="font-headline text-headline-lg-mobile text-light-primary text-balance">Find Student Accommodation</h1>
          <p className="font-body text-body-md text-light-on-surface-variant text-pretty">Explore available rooms and find a place that suits your needs.</p>
        </div>
        <Link to="/agent" className="inline-flex w-fit items-center gap-2 rounded-full bg-electric-blue px-5 py-2.5 font-label text-label-lg text-light-on-primary transition-colors hover:bg-electric-blue-hover">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add_home</span>
          List a Property
        </Link>
      </section>

      <section aria-label="Quick accommodation filters" className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <select aria-label="Number of Students" value={capacity} onChange={(e) => setCapacity(e.target.value)} className={select}>
            <option value="">Students</option>
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} student{n > 1 ? 's' : ''}</option>)}
          </select>
          <select aria-label="Budget" value={budget} onChange={(e) => setBudget(e.target.value)} className={select}>
            <option value="">Budget</option>
            {BUDGETS.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
          </select>
          <select aria-label="Location" value={area} onChange={(e) => setArea(e.target.value)} className={select}>
            <option value="">Location</option>
            {areas.map((a) => <option key={a}>{a}</option>)}
          </select>
          <button type="button" onClick={() => setSheet(true)} className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-md text-light-primary hover:bg-light-surface-container-low">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">tune</span>
            More Filters
            {facilities.length > 0 ? <span className="rounded-full bg-electric-blue px-1.5 py-0.5 text-label-md leading-none text-light-on-primary">{facilities.length}</span> : null}
          </button>
        </div>
        <div className="flex items-center justify-between">
          <p className="font-label text-label-md text-light-on-surface-variant" aria-live="polite">
            {isLoading ? 'Loading listings…' : `${filtered.length} ${filtered.length === 1 ? 'listing' : 'listings'}`}
          </p>
          {activeFilters > 0 ? <button type="button" onClick={clear} className="font-label text-label-md text-electric-blue hover:underline">Clear filters</button> : null}
        </div>
      </section>

      {error ? <StateMessage icon="error" title="Could not load accommodation" description={error} actionLabel="Try again" onAction={reload} /> : null}

      <section aria-label="Property listings" className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {filtered.map((l) => {
          const cover = l.image_keys[0] ? urls[l.image_keys[0]] : undefined;
          return (
            <article key={l.id} className="flex flex-col overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest">
              {cover ? <img loading="lazy" decoding="async" src={cover} alt={l.title} className="h-48 w-full object-cover" /> : l.cover_image_url ? <img loading="lazy" decoding="async" src={l.cover_image_url} alt={l.title} className="h-48 w-full object-cover" /> : <div className="flex h-52 w-full items-center justify-center bg-sky-tint text-electric-blue"><span className="material-symbols-outlined text-[32px]" aria-hidden="true">apartment</span></div>}
              <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-col gap-0.5">
                    <h2 className="font-title text-title-lg text-light-primary">{l.title}</h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant">{[l.area, capacityLabel(l.max_capacity)].filter(Boolean).join(' · ')}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-title text-title-md tabular-nums text-electric-blue">{formatNaira(l.annual_price_naira)}</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">per year</p>
                  </div>
                </div>
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty">{l.short_description}</p>
                {l.facilities.length > 0 ? (
                  <ul className="flex flex-wrap gap-1.5">
                    {l.facilities.slice(0, 4).map((f) => <li key={f} className="rounded-full bg-light-surface-container-low px-2.5 py-1 font-label text-label-md text-light-on-surface">{f}</li>)}
                  </ul>
                ) : null}
                <Link to={`/accommodation/${l.id}`} className="mt-auto rounded-full bg-sky-tint py-2.5 text-center font-label text-label-lg text-electric-blue transition-colors hover:bg-light-secondary-container">View Property</Link>
              </div>
            </article>
          );
        })}
      </section>

      {data && listings.length === 0 ? (
        <StateMessage icon="home_work" title="No accommodation listed yet" description="Approved properties will appear here." />
      ) : null}
      {data && listings.length > 0 && filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest px-6 py-10 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-sky-tint"><span className="material-symbols-outlined text-[24px] text-electric-blue" aria-hidden="true">home_work</span></div>
          <h2 className="font-title text-title-md text-light-primary">No accommodation available for this selection.</h2>
          <p className="font-body text-body-md text-light-on-surface-variant">Try changing your filters to explore more available properties.</p>
          <button type="button" onClick={clear} className="rounded-full bg-electric-blue px-5 py-2.5 font-label text-label-lg text-light-on-primary hover:bg-electric-blue-hover">Clear Filters</button>
        </div>
      ) : null}

      <SafetyNotice id="accommodation-safety" />

      {sheet ? (
        <Modal
          title="Filters"
          onClose={() => setSheet(false)}
          footer={
            <>
              <button type="button" onClick={() => setFacilities([])} className="rounded-full border border-light-outline-variant px-5 py-2.5 font-label text-label-lg text-light-primary">Clear</button>
              <button type="button" onClick={() => setSheet(false)} className="rounded-full bg-electric-blue px-5 py-2.5 font-label text-label-lg text-light-on-primary">Apply Filters</button>
            </>
          }
        >
          <p className="mb-2 font-label text-label-lg text-light-primary">Facilities</p>
          <div className="flex flex-wrap gap-2">
            {FACILITIES.filter((f) => f !== 'Others').map((f) => {
              const on = facilities.includes(f);
              return (
                <button
                  key={f}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setFacilities((c) => (on ? c.filter((x) => x !== f) : [...c, f]))}
                  className={on ? 'rounded-full bg-electric-blue px-3.5 py-1.5 font-label text-label-md text-light-on-primary' : 'rounded-full border border-light-outline-variant px-3.5 py-1.5 font-label text-label-md text-light-on-surface-variant'}
                >
                  {f}
                </button>
              );
            })}
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
