// apps/platform/src/lib/profileEvents.ts (new)
// Lets every copy of the profile data (top bar and pages) reload after a change.
const PROFILE_CHANGED = 'fustechhub:profile-changed';

export function notifyProfileChanged(): void {
  window.dispatchEvent(new Event(PROFILE_CHANGED));
}

export function onProfileChanged(listener: () => void): () => void {
  window.addEventListener(PROFILE_CHANGED, listener);
  return () => window.removeEventListener(PROFILE_CHANGED, listener);
}