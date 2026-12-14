// apps/platform/src/components/ShareButton.tsx (NEW)
// Opens the phone's share sheet when available, otherwise copies the link.
import { useState } from 'react';

interface Props {
  url: string;
  title: string;
  label?: string;       // Shown next to the icon. Leave out for an icon-only button.
  className?: string;
}

export function ShareButton({ url, title, label, className }: Props) {
  const [copied, setCopied] = useState(false);

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // The person closed the share sheet. Nothing to do.
    }
  }

  return (
    <button
      type="button"
      onClick={() => void share()}
      aria-label={label ?? `Share ${title}`}
      title="Share"
      className={className ?? 'inline-flex items-center gap-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-label text-label-md text-light-primary'}
    >
      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{copied ? 'check' : 'share'}</span>
      {label ? <span>{copied ? 'Link copied' : label}</span> : null}
    </button>
  );
}
