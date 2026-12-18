import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Modal } from '../Modal';
import { RichTextEditor } from './RichTextEditor';
import { useSignedUrls } from '../../hooks/useSignedUrls';
import { resizeCover } from '../../lib/resizeImage';
import { errorClass, inputClass, labelClass, primaryButton, secondaryButton } from '../../lib/ui';
import { uploadMedia } from '../../services/media';
import { describeNotifyResult, notifyStudentsOfUpdate } from '../../services/notifyFunctions';
import { createUpdate, editUpdate, type UpdateItem } from '../../services/updates';

const ADMIN_PRESETS = [
  'FUSTECH Resumption Guide',
  'Student Orientation Programme',
  'Important Practical Session Tomorrow',
  'Course Registration Reminder',
  'Exam Timetable Notice',
];
const HOD_PRESETS = [
  'Important Practical Session Tomorrow',
  'Departmental Orientation Schedule',
  'Course Registration Reminder',
  'Exam Timetable Notice',
];
const CUSTOM = 'Custom';
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
// Button labels stay short so cards stay tidy. Longer labels are cut off on the card, with the full text on hover.
export const CTA_LABEL_MAX = 24;

interface UpdateEditorProps {
  mode: 'admin' | 'hod';
  initial?: UpdateItem;
  onSaved: () => void;
  onCancel: () => void;
}

// ISO timestamp <-> the value a datetime-local input understands.
function toLocalInput(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export function UpdateEditor({ mode, initial, onSaved, onCancel }: UpdateEditorProps) {
  const presets = mode === 'admin' ? ADMIN_PRESETS : HOD_PRESETS;
  const startsCustom = initial ? !presets.includes(initial.title) : false;

  const [preset, setPreset] = useState(initial ? (startsCustom ? CUSTOM : initial.title) : presets[0]!);
  const [customTitle, setCustomTitle] = useState(startsCustom ? initial!.title : '');
  const [body, setBody] = useState(initial?.body ?? '');
  const [ctaLabel, setCtaLabel] = useState(initial?.cta_label ?? '');
  const [ctaUrl, setCtaUrl] = useState(initial?.cta_url ?? '');
  const [eventAt, setEventAt] = useState(toLocalInput(initial?.event_at ?? null));
  const [coverKey, setCoverKey] = useState<string | null>(initial?.cover_image_key ?? null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const signed = useSignedUrls([coverKey]);
  const shownCover = coverPreview ?? (coverKey ? signed[coverKey] : undefined);

  function onPickFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError('Use a JPG, PNG or WebP image.');
      return;
    }
    setError(null);
    if (coverPreview) URL.revokeObjectURL(coverPreview);
    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
  }

  function removeCover() {
    if (coverPreview) URL.revokeObjectURL(coverPreview);
    setCoverFile(null);
    setCoverPreview(null);
    setCoverKey(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const title = (preset === CUSTOM ? customTitle : preset).trim();
    if (!title) return setError('Enter a title for the update.');
    if (!body.trim()) return setError('Write the update content.');

    const label = ctaLabel.trim();
    const url = ctaUrl.trim();
    if (label.length > CTA_LABEL_MAX) return setError(`The button label can be at most ${CTA_LABEL_MAX} characters.`);
    if ((label && !url) || (!label && url)) return setError('Add both a button label and a link, or leave both empty.');
    if (url && !/^https?:\/\/\S+$/i.test(url)) return setError('The link must start with http:// or https://.');

    setBusy(true);
    try {
      let key = coverKey;
      if (coverFile) {
        const resized = await resizeCover(coverFile);
        if (resized.size > 5 * 1024 * 1024) throw new Error('The cover image is too large. Choose a smaller one.');
        key = await uploadMedia('update-cover', resized);
      }

      const input = {
        title,
        body: body.trim(),
        coverImageKey: key,
        ctaLabel: label || null,
        ctaUrl: url || null,
        eventAt: eventAt ? new Date(eventAt).toISOString() : null,
      };

      if (initial) {
        await editUpdate(initial.id, input);
        onSaved();
      } else {
        const id = await createUpdate(input);
        // The update is already published. Report the notification outcome, then close.
        const result = await notifyStudentsOfUpdate(id);
        window.alert(describeNotifyResult(result));
        onSaved();
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The update could not be saved.');
      setBusy(false);
    }
  }

  return (
    <Modal
      title={initial ? 'Edit Update' : 'Create Update'}
      onClose={busy ? () => undefined : onCancel}
      footer={
        <>
          <button type="button" className={secondaryButton} onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="submit" form="update-editor-form" className={primaryButton} disabled={busy}>
            {busy ? 'Saving…' : initial ? 'Save Changes' : 'Publish Update'}
          </button>
        </>
      }
    >
      <form id="update-editor-form" onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          {initial ? `Published by ${initial.publisher_name}. The original publisher stays on the update.` : mode === 'admin' ? 'Publisher: Admin' : 'Publisher: you (HOD)'}
        </p>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="update-title" className={labelClass}>Update Title</label>
          <select id="update-title" value={preset} onChange={(e) => setPreset(e.target.value)} className={inputClass}>
            {presets.map((item) => <option key={item} value={item}>{item}</option>)}
            <option value={CUSTOM}>{CUSTOM}</option>
          </select>
        </div>

        {preset === CUSTOM ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="update-custom-title" className={labelClass}>Custom Title</label>
            <input id="update-custom-title" value={customTitle} maxLength={200} onChange={(e) => setCustomTitle(e.target.value)} className={inputClass} placeholder="Enter your title" />
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <span className={labelClass}>Cover Image (optional)</span>
          {shownCover ? (
            <div className="flex flex-col gap-2">
              <img loading="lazy" decoding="async" src={shownCover} alt="Cover preview" className="h-40 w-full rounded-xl object-cover" />
              <div className="flex gap-2">
                <button type="button" className={secondaryButton} onClick={() => fileRef.current?.click()}>Replace</button>
                <button type="button" className={secondaryButton} onClick={removeCover}>Remove</button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-light-outline-variant px-4 py-6 font-label text-label-lg text-light-on-surface-variant hover:bg-light-surface-container"
            >
              <span className="material-symbols-outlined" aria-hidden="true">add_photo_alternate</span>
              Upload cover image
            </button>
          )}
          <input ref={fileRef} type="file" accept={ACCEPTED_TYPES.join(',')} className="hidden" onChange={onPickFile} />
        </div>

        <div className="flex flex-col gap-1.5">
          <span id="update-body-label" className={labelClass}>Update Content</span>
          <RichTextEditor labelId="update-body-label" initialValue={body} onChange={setBody} />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="update-event" className={labelClass}>Event date and time (optional)</label>
          <input id="update-event" type="datetime-local" value={eventAt} onChange={(e) => setEventAt(e.target.value)} className={inputClass} />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="update-cta-label" className={labelClass}>Button label (optional)</label>
            <input id="update-cta-label" value={ctaLabel} maxLength={CTA_LABEL_MAX} onChange={(e) => setCtaLabel(e.target.value)} className={inputClass} placeholder="Register Now" />
            <span className="font-body text-body-sm text-light-on-surface-variant">{ctaLabel.length}/{CTA_LABEL_MAX}</span>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="update-cta-url" className={labelClass}>Button link (optional)</label>
            <input id="update-cta-url" type="url" value={ctaUrl} onChange={(e) => setCtaUrl(e.target.value)} className={inputClass} placeholder="https://" />
          </div>
        </div>

        {error ? <p role="alert" className={errorClass}>{error}</p> : null}
      </form>
    </Modal>
  );
}