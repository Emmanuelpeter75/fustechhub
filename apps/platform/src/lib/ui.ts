// Shared class names for forms and buttons used across the admin and HOD pages.
export const inputClass =
  'w-full rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-3 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-electric-blue focus:ring-2 focus:ring-electric-blue/20 focus:outline-none';
export const labelClass = 'font-label text-label-md text-light-primary';
export const errorClass = 'font-body text-body-sm text-light-error';
export const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-full bg-electric-blue px-5 py-3 font-label text-label-lg text-light-on-primary transition-colors duration-state-change hover:bg-electric-blue-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue disabled:opacity-60';
export const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-5 py-3 font-label text-label-lg text-light-primary transition-colors hover:bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue disabled:opacity-60';
export const dangerButton =
  'inline-flex items-center justify-center gap-2 rounded-full bg-light-error px-5 py-3 font-label text-label-lg text-light-on-error transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-error disabled:opacity-60';
export const cardClass =
  'rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-4';

export function formatDate(value: string | null | undefined): string {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '';
  return new Date(value).toLocaleString('en-NG', {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

export function timeAgo(value: string): string {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(value);
}
