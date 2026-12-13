export type ThemeMode = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'fustechhub-theme';
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

export function getStoredTheme(): ThemeMode {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system';
}

export function applyTheme(mode: ThemeMode): void {
  const isDark = mode === 'dark' || (mode === 'system' && darkQuery.matches);
  document.documentElement.classList.toggle('dark', isDark);
}

// The General Settings toggle will call this.
export function setTheme(mode: ThemeMode): void {
  localStorage.setItem(STORAGE_KEY, mode);
  applyTheme(mode);
}

darkQuery.addEventListener('change', () => {
  if (getStoredTheme() === 'system') applyTheme('system');
});

applyTheme(getStoredTheme());