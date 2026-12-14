import { useCallback, useState } from 'react';

// Like useState, but the value survives a page refresh or a trip to another page.
// It is kept in sessionStorage (this browser tab only) and cleared when the tab closes.
// Never use it for passwords.
export function useDraftState<T>(key: string, initial: T): [T, (value: T) => void] {
  const storageKey = `fustechhub:draft:${key}`;

  const [value, setValue] = useState<T>(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      return saved === null ? initial : (JSON.parse(saved) as T);
    } catch {
      return initial;
    }
  });

  const update = useCallback(
    (next: T) => {
      setValue(next);
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Storage can be full or blocked. The form still works, it just will not be remembered.
      }
    },
    [storageKey],
  );

  return [value, update];
}

export function clearDrafts(prefix: string): void {
  try {
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith(`fustechhub:draft:${prefix}`))
      .forEach((k) => sessionStorage.removeItem(k));
  } catch {
    // ignore
  }
}
