import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useSignedUrls } from '../../hooks/useSignedUrls';
import { AREAS, FACILITIES, MAX_PHOTOS, MAX_VIDEO_MB, MAX_VIDEO_SECONDS, MIN_PHOTOS } from '../../lib/accommodation';
import {
  uploadListingPhoto, uploadListingVideo, type AgentListing, type ListingFields,
} from '../../services/agent';
import { AgentErrorBox, agentInput, agentLabel } from './AgentAuthShell';

interface MediaItem { key: string; preview?: string }
interface SlotState { item: MediaItem | null; progress: number | null; error: string | null }

const SLOT_LABELS = [
  '1. Front / Exterior of Property (Required)',
  '2. Available Room or Bedroom (Required)',
  '3. Toilet / Bathroom (Required)',
  '4. Kitchen or Relevant Area (Optional)',
];

interface Props {
  initial?: AgentListing;
  submitLabel: string;
  cancelTo: string;
  disabled?: boolean;
  onSubmit: (fields: ListingFields) => Promise<void>;
}

const section = 'flex flex-col gap-4 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-5 sm:p-6';
const sectionTitle = 'font-headline text-title-lg text-light-primary';

// Used for both "Add New Listing" and "Edit Listing" so the two screens always match.
export default function ListingForm({ initial, submitLabel, cancelTo, disabled, onSubmit }: Props) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [area, setArea] = useState(initial?.area ?? AREAS[0]!);
  const [address, setAddress] = useState(initial?.address ?? '');
  const [rent, setRent] = useState(initial ? String(initial.annual_price_naira) : '');
  const [capacity, setCapacity] = useState(String(initial?.max_capacity ?? 1));
  const [short, setShort] = useState(initial?.short_description ?? '');
  const [full, setFull] = useState(initial?.description ?? '');
  const [facilities, setFacilities] = useState<string[]>(initial?.facilities ?? []);
  const [slots, setSlots] = useState<SlotState[]>(() =>
    Array.from({ length: MAX_PHOTOS }, (_, i) => ({
      item: initial?.image_keys[i] ? { key: initial.image_keys[i]! } : null,
      progress: null,
      error: null,
    })),
  );
  const [othersText, setOthersText] = useState('');
  const [video, setVideo] = useState<MediaItem | null>(initial?.video_key ? { key: initial.video_key } : null);
  const [videoProgress, setVideoProgress] = useState<number | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const slotInputs = useRef<(HTMLInputElement | null)[]>([]);
  const videoInput = useRef<HTMLInputElement>(null);

  const photos = slots.flatMap((slot) => (slot.item ? [slot.item] : []));
  const uploading = slots.filter((slot) => slot.progress !== null).length + (videoProgress !== null ? 1 : 0);
  const urls = useSignedUrls([...photos.map((p) => p.key), video?.key]);
  const areaOptions = AREAS.includes(area) ? AREAS : [area, ...AREAS];
  const locked = disabled || busy;

  function patchSlot(index: number, patch: Partial<SlotState>) {
    setSlots((current) => current.map((slot, i) => (i === index ? { ...slot, ...patch } : slot)));
  }

  function toggleFacility(name: string) {
    setFacilities((current) => (current.includes(name) ? current.filter((f) => f !== name) : [...current, name]));
  }

  async function addPhoto(index: number, files: FileList | null) {
    const file = files?.[0];
    const input = slotInputs.current[index];
    if (!file) return;
    patchSlot(index, { error: null, progress: 0 });
    try {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Use a JPG, PNG or WebP photo.');
      const key = await uploadListingPhoto(file, (percent) => patchSlot(index, { progress: percent }));
      patchSlot(index, { item: { key, preview: URL.createObjectURL(file) }, progress: null, error: null });
    } catch (caught) {
      patchSlot(index, { progress: null, error: caught instanceof Error ? caught.message : 'The photo could not be uploaded.' });
    } finally {
      if (input) input.value = '';
    }
  }

  async function addVideo(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setVideoError(null);
    setVideoProgress(0);
    try {
      const key = await uploadListingVideo(file, setVideoProgress);
      setVideo({ key, preview: URL.createObjectURL(file) });
    } catch (caught) {
      setVideoError(caught instanceof Error ? caught.message : 'The video could not be uploaded.');
    } finally {
      setVideoProgress(null);
      if (videoInput.current) videoInput.current.value = '';
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const rentNumber = Number(rent);
    if (title.trim().length < 3) return setError('Enter the property title.');
    if (address.trim().length < 5) return setError('Enter the full property address.');
    if (!Number.isInteger(rentNumber) || rentNumber < 1000) return setError('Enter the annual rent as a whole number in naira.');
    if (short.trim().length < 10) return setError('The short description needs at least 10 characters.');
    if (short.trim().length > 160) return setError('The short description can be at most 160 characters.');
    if (full.trim().length < 30) return setError('The full description needs at least 30 characters.');
    if (photos.length < MIN_PHOTOS) return setError(`Upload at least ${MIN_PHOTOS} real photos of the property (up to ${MAX_PHOTOS}).`);
    if (facilities.includes('Others') && othersText.trim().length > 200) return setError('Other facilities can be at most 200 characters.');
    if (uploading > 0) return setError('Please wait for uploads to finish.');

    setBusy(true);
    try {
      await onSubmit({
        title: title.trim(), area, address: address.trim(), annual_price_naira: rentNumber,
        max_capacity: Number(capacity), short_description: short.trim(),
        description: facilities.includes('Others') && othersText.trim() ? `${full.trim()}\n\nOther facilities: ${othersText.trim()}` : full.trim(),
        facilities, image_keys: photos.map((p) => p.key), video_key: video?.key ?? null,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.');
      setBusy(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
      {error ? <AgentErrorBox message={error} /> : null}

      <section className={section}>
        <h2 className={sectionTitle}>Property Information</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label htmlFor="l-title" className={agentLabel}>Property Title</label>
            <input id="l-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} disabled={locked} className={agentInput} placeholder="e.g. Palmview Student Lodge" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="l-area" className={agentLabel}>Location / Area</label>
            <select id="l-area" value={area} onChange={(e) => setArea(e.target.value)} disabled={locked} className={agentInput}>
              {areaOptions.map((a) => <option key={a}>{a}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="l-rent" className={agentLabel}>Annual Rent (₦)</label>
            <input id="l-rent" type="number" inputMode="numeric" min={1000} value={rent} onChange={(e) => setRent(e.target.value)} disabled={locked} className={`${agentInput} tabular-nums`} placeholder="220000" />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label htmlFor="l-address" className={agentLabel}>Full Property Address</label>
            <input id="l-address" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={200} disabled={locked} className={agentInput} placeholder="Plot 14, Greenfield Close, Phase 2, Epe" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="l-capacity" className={agentLabel}>Maximum Capacity</label>
            <select id="l-capacity" value={capacity} onChange={(e) => setCapacity(e.target.value)} disabled={locked} className={agentInput}>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} {n === 1 ? 'Person' : 'Persons'}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label htmlFor="l-short" className={agentLabel}>Short Description</label>
            <input id="l-short" value={short} onChange={(e) => setShort(e.target.value)} maxLength={160} disabled={locked} className={agentInput} placeholder="One line students see on the listing card" />
            <span className="font-body text-body-sm text-light-on-surface-variant">{short.length}/160</span>
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label htmlFor="l-full" className={agentLabel}>Full Property Description</label>
            <textarea id="l-full" rows={5} value={full} onChange={(e) => setFull(e.target.value)} maxLength={3000} disabled={locked} className={agentInput} />
          </div>
        </div>
      </section>

      <section className={section}>
        <h2 className={sectionTitle}>Facilities</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {FACILITIES.map((name) => (
            <label key={name} className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-light-outline-variant px-3.5 py-2.5">
              <input type="checkbox" checked={facilities.includes(name)} onChange={() => toggleFacility(name)} disabled={locked} className="rounded text-electric-blue" />
              <span className="font-label text-label-md text-light-on-surface">{name}</span>
            </label>
          ))}
        </div>
        {facilities.includes('Others') ? (
          <input value={othersText} onChange={(e) => setOthersText(e.target.value)} maxLength={200} disabled={locked} className={`${agentInput} text-body-sm`} placeholder="Specify other facilities (optional)" />
        ) : null}
      </section>

      <section className={section}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className={sectionTitle}>Property Images &amp; Walkthrough Video</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Upload {MIN_PHOTOS} to {MAX_PHOTOS} actual property photos (no stock or AI images) and up to 1 short walkthrough video.
            </p>
          </div>
          <span className="rounded-full bg-sky-tint px-3 py-1 font-label text-label-sm tabular-nums text-light-secondary">{photos.length} / {MAX_PHOTOS} Photos</span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {slots.map((slot, index) => {
            const src = slot.item ? slot.item.preview ?? urls[slot.item.key] : undefined;
            return (
              <div key={index} className="flex flex-col gap-2.5 rounded-xl border border-dashed border-light-outline-variant bg-light-surface-container-low p-4">
                <span className="font-label text-label-sm text-light-primary">{SLOT_LABELS[index]}</span>
                <input
                  ref={(el) => { slotInputs.current[index] = el; }}
                  type="file" accept="image/jpeg,image/png,image/webp" hidden
                  onChange={(e) => void addPhoto(index, e.target.files)}
                />
                {slot.item ? (src ? <img loading="lazy" decoding="async" src={src} alt={`Property photo ${index + 1}`} className="h-32 w-full rounded-lg object-cover" /> : <div className="h-32 w-full rounded-lg bg-light-surface-container" />) : null}
                {slot.progress !== null ? (
                  <div className="flex flex-col gap-1">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-light-outline-variant/40">
                      <div className="h-1.5 bg-electric-blue transition-all" style={{ width: `${slot.progress}%` }} />
                    </div>
                    <span className="font-body text-body-sm text-light-on-surface-variant">{slot.progress < 100 ? `Uploading… ${slot.progress}%` : 'Finishing…'}</span>
                  </div>
                ) : null}
                {slot.error ? <p role="alert" className="font-body text-body-sm text-light-error">{slot.error}</p> : null}
                <div className="flex items-center gap-2">
                  <button type="button" disabled={locked || slot.progress !== null} onClick={() => slotInputs.current[index]?.click()} className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-label text-label-sm text-light-primary disabled:opacity-50">
                    {slot.item ? 'Replace' : 'Upload Photo'}
                  </button>
                  {slot.item ? (
                    <button type="button" disabled={locked} onClick={() => patchSlot(index, { item: null, error: null })} className="rounded-lg bg-light-error-container px-3 py-1.5 font-label text-label-sm text-light-on-error-container disabled:opacity-50">Remove</button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 rounded-xl border border-dashed border-light-outline-variant bg-light-surface-container-low p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-[22px] text-light-secondary" aria-hidden="true">videocam</span>
              <div>
                <span className="block font-label text-label-md text-light-primary">Walkthrough Video (Optional, max 1)</span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Show the whole house. MP4, WebM or MOV, up to {MAX_VIDEO_MB} MB and {MAX_VIDEO_SECONDS} seconds (720p is enough).
                </span>
              </div>
            </div>
            <input ref={videoInput} type="file" accept="video/mp4,video/webm,video/quicktime" hidden onChange={(e) => void addVideo(e.target.files)} />
            <div className="flex items-center gap-2">
              <button type="button" disabled={locked || videoProgress !== null} onClick={() => videoInput.current?.click()} className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-sm text-light-primary disabled:opacity-50">
                {video ? 'Replace Video' : 'Upload Video'}
              </button>
              {video ? (
                <button type="button" disabled={locked} onClick={() => setVideo(null)} className="rounded-lg bg-light-error-container px-3 py-2 font-label text-label-sm text-light-on-error-container disabled:opacity-50">Remove</button>
              ) : null}
            </div>
          </div>
          {videoProgress !== null ? (
            <div className="flex flex-col gap-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-light-outline-variant/40">
                <div className="h-1.5 bg-electric-blue transition-all" style={{ width: `${videoProgress}%` }} />
              </div>
              <span className="font-body text-body-sm text-light-on-surface-variant">{videoProgress < 100 ? `Uploading video… ${videoProgress}%` : 'Finishing…'}</span>
            </div>
          ) : null}
          {videoError ? <p role="alert" className="font-body text-body-sm text-light-error">{videoError}</p> : null}
          {video && (video.preview ?? urls[video.key]) ? <video src={video.preview ?? urls[video.key]} controls className="max-h-56 w-full rounded-xl bg-hero-top" /> : null}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <Link to={cancelTo} className="rounded-xl bg-light-surface-container-low px-5 py-2.5 font-label text-label-lg text-light-primary">Cancel</Link>
        <button type="submit" disabled={locked || uploading > 0} className="rounded-xl bg-electric-blue px-6 py-2.5 font-label text-label-lg text-light-on-primary hover:bg-electric-blue-hover disabled:opacity-60">
          {busy ? 'Submitting…' : uploading > 0 ? 'Uploading…' : submitLabel}
        </button>
      </div>
    </form>
  );
}