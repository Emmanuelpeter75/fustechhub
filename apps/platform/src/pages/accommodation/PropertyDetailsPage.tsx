import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { StateMessage } from '@fustechhub/ui';
import { formatNaira } from '@fustechhub/shared';
import { Modal } from '../../components/Modal';
import { SafetyNotice } from '../../components/accommodation/SafetyNotice';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useSignedUrls } from '../../hooks/useSignedUrls';
import { FACILITY_ICONS } from '../../lib/accommodation';
import { fetchPublicListing } from '../../services/accommodation';

function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || 'A';
}

export default function PropertyDetailsPage() {
  const { propertyId } = useParams();
  const [idx, setIdx] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);

  const load = useCallback(() => fetchPublicListing(propertyId ?? ''), [propertyId]);
  const { data, error, isLoading, reload } = useAsyncData(load);
  const keys = [...(data?.image_keys ?? []), data?.video_key];
  const urls = useSignedUrls(keys);
  const images = (data?.image_keys ?? []).map((k) => urls[k]).filter((u): u is string => Boolean(u));
  const total = images.length;
  const current = total > 0 ? images[((idx % total) + total) % total] : data?.cover_image_url ?? undefined;
  const videoUrl = data?.video_key ? urls[data.video_key] : undefined;

  useEffect(() => { setIdx(0); }, [propertyId]);

  if (isLoading) return <p className="text-sm text-light-on-surface-variant">Loading…</p>;
  if (error) return <StateMessage icon="error" title="Could not load this property" description={error} actionLabel="Try again" onAction={reload} />;
  if (!data) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-1 pt-1 md:px-6 md:pt-3">
        <StateMessage icon="search_off" title="This property is not available" description="It may have been removed or is not yet approved." />
        <Link to="/accommodation" className="self-center font-label text-label-lg text-electric-blue hover:underline">Back to Accommodation</Link>
      </div>
    );
  }

  const agent = data.agent;
  const price = formatNaira(data.annual_price_naira);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-1 pb-28 pt-1 md:px-6 md:pb-12 md:pt-3">
      <div className="flex items-center justify-between gap-2">
        <Link to="/accommodation" className="inline-flex items-center gap-1.5 py-1 font-label text-label-lg text-electric-blue hover:text-electric-blue-hover">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
          Back to Accommodation
        </Link>
        <a href="#property-safety" className="inline-flex items-center gap-1 font-label text-label-md text-light-on-surface-variant hover:text-light-primary">
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">shield</span>
          Safety notice
        </a>
      </div>

      <section aria-label="Property image gallery" className="flex flex-col gap-2.5">
        <div className="relative overflow-hidden rounded-2xl bg-light-surface-container">
          {current ? (
            <button type="button" onClick={() => setLightbox(true)} aria-label="View larger property photo" className="block w-full focus-visible:outline-none">
              <img loading="lazy" decoding="async" src={current} alt={data.title} className="h-60 w-full object-cover sm:h-80" />
            </button>
          ) : <div className="h-60 w-full sm:h-80" />}
          {total > 1 ? (
            <>
              <button type="button" onClick={() => setIdx((i) => i - 1)} aria-label="Previous photo" className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-hero-top/75 text-light-on-primary hover:bg-hero-top">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">chevron_left</span>
              </button>
              <button type="button" onClick={() => setIdx((i) => i + 1)} aria-label="Next photo" className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-hero-top/75 text-light-on-primary hover:bg-hero-top">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">chevron_right</span>
              </button>
              <span className="absolute bottom-3 right-3 rounded-full bg-hero-top/80 px-3 py-1 font-label text-label-md tabular-nums text-light-on-primary">{(((idx % total) + total) % total) + 1} / {total}</span>
            </>
          ) : null}
        </div>
        {total > 1 || data.video_key ? (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {images.map((src, i) => (
              <button key={src} type="button" onClick={() => setIdx(i)} aria-label={`Photo ${i + 1}`} className={`h-12 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${i === (((idx % total) + total) % total) ? 'border-electric-blue' : 'border-transparent'}`}>
                <img loading="lazy" decoding="async" src={src} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
            {data.video_key ? (
              <button type="button" onClick={() => setVideoOpen(true)} disabled={!videoUrl} className="flex h-12 w-20 shrink-0 items-center justify-center gap-1 rounded-lg border border-light-outline-variant bg-hero-top text-light-on-primary disabled:opacity-60">
                <span className="material-symbols-outlined text-[18px] text-sky-bright" aria-hidden="true">play_circle</span>
                <span className="font-label text-label-md">Video</span>
              </button>
            ) : null}
          </div>
        ) : null}
      </section>

      <section aria-label="Property overview" className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-success px-2.5 py-0.5 font-label text-label-md text-light-on-primary">Available listing</span>
          {data.max_capacity ? <span className="rounded-full bg-light-surface-container-low px-2.5 py-0.5 font-label text-label-md text-light-primary">Max {data.max_capacity} student{data.max_capacity > 1 ? 's' : ''}</span> : null}
        </div>
        <h1 className="font-headline text-headline-lg-mobile text-light-primary text-balance">{data.title}</h1>
        <p className="flex items-start gap-1.5 font-body text-body-md text-light-on-surface-variant">
          <span className="material-symbols-outlined mt-0.5 shrink-0 text-[18px] text-electric-blue" aria-hidden="true">location_on</span>
          <span>{[data.address, data.area].filter(Boolean).join(' · ')}</span>
        </p>
        <div className="flex items-baseline justify-between gap-3 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-4">
          <div className="flex items-baseline gap-1.5">
            <span className="font-headline text-headline-md tabular-nums text-electric-blue">{price}</span>
            <span className="font-body text-body-md text-light-on-surface-variant">per year</span>
          </div>
        </div>
        <p className="font-body text-body-sm text-light-on-surface-variant">Availability is confirmed by the agent. Check it before you pay.</p>
      </section>

      <section aria-labelledby="about-heading" className="flex flex-col gap-2 border-t border-light-outline-variant/60 pt-2">
        <h2 id="about-heading" className="font-headline text-headline-sm text-light-primary">About This Property</h2>
        <p className="whitespace-pre-line font-body text-body-md text-light-on-surface-variant text-pretty">{data.description || data.short_description}</p>
      </section>

      {data.facilities.length > 0 ? (
        <section aria-labelledby="facilities-heading" className="flex flex-col gap-3 border-t border-light-outline-variant/60 pt-2">
          <h2 id="facilities-heading" className="font-headline text-headline-sm text-light-primary">Facilities &amp; Features</h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {data.facilities.map((f) => (
              <div key={f} className="flex items-center gap-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5">
                <span className="material-symbols-outlined text-[18px] text-electric-blue" aria-hidden="true">{FACILITY_ICONS[f] ?? 'check_circle'}</span>
                <span className="font-label text-label-md text-light-primary">{f}</span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {data.max_capacity ? (
        <section aria-labelledby="capacity-heading" className="flex flex-col gap-2.5 border-t border-light-outline-variant/60 pt-2">
          <h2 id="capacity-heading" className="font-headline text-headline-sm text-light-primary">Room Capacity</h2>
          <div className="flex items-center gap-3 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-4">
            <div className="flex items-center gap-0.5 text-electric-blue" aria-hidden="true">
              {Array.from({ length: data.max_capacity }).map((_, i) => <span key={i} className="material-symbols-outlined text-[20px]">person</span>)}
            </div>
            <p className="font-body text-body-md text-light-on-surface">Up to {data.max_capacity} student{data.max_capacity > 1 ? 's' : ''} can stay in this property.</p>
          </div>
        </section>
      ) : null}

      {agent ? (
        <section aria-labelledby="agent-heading" className="flex flex-col gap-3 border-t border-light-outline-variant/60 pt-2">
          <h2 id="agent-heading" className="font-headline text-headline-sm text-light-primary">Property Agent</h2>
          <div className="flex items-center gap-3.5 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sky-tint font-label text-label-lg text-electric-blue">{initials(agent.agency_name || agent.name)}</div>
            <div className="flex min-w-0 flex-col gap-1">
              <h3 className="font-title text-title-md text-light-primary">{agent.agency_name || agent.name}</h3>
              {agent.agency_name ? <p className="font-body text-body-sm text-light-on-surface-variant">{agent.name}</p> : null}
              <span className="inline-flex w-fit items-center gap-1 rounded-full bg-light-secondary-container px-2.5 py-0.5 font-label text-label-md text-light-on-secondary-container">
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">mark_email_read</span>
                Email-verified agent
              </span>
            </div>
          </div>
        </section>
      ) : null}

      <div id="property-safety" className="scroll-mt-20">
        <SafetyNotice collapsible id="property-notice" />
      </div>

      <div className="sticky bottom-24 z-20 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest px-5 py-3.5 shadow-lg md:bottom-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col">
            <span className="font-title text-title-md tabular-nums text-electric-blue">{price}</span>
            <span className="font-body text-body-sm text-light-on-surface-variant">per year</span>
          </div>
          <button type="button" onClick={() => setContactOpen(true)} disabled={!agent?.phone} className="max-w-[220px] flex-1 rounded-full bg-electric-blue px-5 py-3 font-label text-label-lg text-light-on-primary transition-colors hover:bg-electric-blue-hover disabled:opacity-60">
            Contact Agent
          </button>
        </div>
      </div>

      {lightbox && current ? (
        <div role="dialog" aria-modal="true" aria-label="Property photo gallery" className="fixed inset-0 z-[80] flex flex-col items-center justify-center gap-4 bg-hero-top/90 px-4" onClick={() => setLightbox(false)}>
          <button type="button" onClick={() => setLightbox(false)} aria-label="Close gallery" className="flex h-10 w-10 items-center justify-center self-end rounded-full bg-glass-surface text-light-on-primary">
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">close</span>
          </button>
          <img loading="lazy" decoding="async" src={current} alt={data.title} onClick={(e) => e.stopPropagation()} className="max-h-[70vh] w-full max-w-2xl rounded-2xl object-contain" />
          {total > 1 ? (
            <div className="flex items-center gap-4" onClick={(e) => e.stopPropagation()}>
              <button type="button" onClick={() => setIdx((i) => i - 1)} className="rounded-full bg-glass-surface px-4 py-2 font-label text-label-md text-light-on-primary">Prev</button>
              <span className="font-label text-label-md tabular-nums text-light-on-primary">{(((idx % total) + total) % total) + 1} / {total}</span>
              <button type="button" onClick={() => setIdx((i) => i + 1)} className="rounded-full bg-glass-surface px-4 py-2 font-label text-label-md text-light-on-primary">Next</button>
            </div>
          ) : null}
        </div>
      ) : null}

      {videoOpen && videoUrl ? (
        <Modal title="Property walkthrough video" onClose={() => setVideoOpen(false)}>
          <video src={videoUrl} controls autoPlay className="max-h-[60vh] w-full rounded-xl bg-hero-top" />
        </Modal>
      ) : null}

      {contactOpen && agent ? (
        <Modal
          title="Contact Agent"
          onClose={() => setContactOpen(false)}
          footer={
            <>
              <button type="button" onClick={() => setContactOpen(false)} className="rounded-full border border-light-outline-variant px-5 py-2.5 font-label text-label-lg text-light-primary">Close</button>
              {agent.phone ? <a href={`tel:${agent.phone.replace(/\s+/g, '')}`} className="rounded-full bg-electric-blue px-5 py-2.5 font-label text-label-lg text-light-on-primary hover:bg-electric-blue-hover">Call {agent.phone}</a> : null}
            </>
          }
        >
          <div className="flex flex-col gap-3">
            <div className="rounded-xl bg-light-surface-container-low p-3.5">
              <p className="font-label text-label-md text-light-primary">{data.title}</p>
              <p className="font-body text-body-sm text-light-on-surface-variant">{data.area} · {price} / year</p>
            </div>
            <p className="font-body text-body-md text-light-on-surface"><span className="font-label text-light-primary">{agent.agency_name || agent.name}</span>{agent.phone ? ` · ${agent.phone}` : ''}</p>
            <p className="rounded-xl bg-light-surface-container-low p-3 font-body text-body-sm text-light-on-surface-variant text-pretty">
              Visit and inspect the property before paying anything, and confirm the agent is allowed to rent it. FUSTECHHub does not collect rent or handle payments.
            </p>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
