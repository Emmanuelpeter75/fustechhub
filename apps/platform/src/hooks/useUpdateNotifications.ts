import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { fetchUpdates, type UpdateItem } from '../services/updates';

const POLL_MS = 2 * 60 * 1000;
const FIRST_VISIT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

function storageKey(userId: string) {
  return `fustechhub:updates-seen:${userId}`;
}

function readSeen(userId: string): number {
  try {
    const stored = window.localStorage.getItem(storageKey(userId));
    if (stored) return Number(stored);
  } catch {
    /* storage unavailable */
  }
  // A new browser starts with the last 7 days counted as new.
  return Date.now() - FIRST_VISIT_WINDOW_MS;
}

function clearedKey(userId: string) {
  return `fustechhub:updates-cleared:${userId}`;
}

function readCleared(userId: string): number {
  try {
    return Number(window.localStorage.getItem(clearedKey(userId)) ?? 0) || 0;
  } catch {
    return 0;
  }
}

function writeSeen(userId: string, value: number) {
  try {
    window.localStorage.setItem(storageKey(userId), String(value));
  } catch {
    /* storage unavailable */
  }
}

// Newly published updates (other than the student's own) drive the bell's red dot and the panel list.
export function useUpdateNotifications(userId: string | null) {
  const { pathname } = useLocation();
  const [allItems, setItems] = useState<UpdateItem[]>([]);
  const [seenAt, setSeenAt] = useState<number>(Number.MAX_SAFE_INTEGER);
  const [clearedAt, setClearedAt] = useState(0);

  useEffect(() => {
    if (userId) {
      setSeenAt(readSeen(userId));
      setClearedAt(readCleared(userId));
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      setItems([]);
      return;
    }
    let current = true;
    const load = () => {
      fetchUpdates(undefined, 10)
        .then((rows) => {
          if (current) setItems(rows.filter((row) => row.publisher_id !== userId));
        })
        .catch(() => {
          /* the bell simply keeps its last state */
        });
    };
    load();
    const timer = window.setInterval(load, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      current = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [userId, pathname]);

  // Updates the student cleared from the bell are hidden. Newer ones appear again.
  const items = allItems.filter((item) => new Date(item.created_at).getTime() > clearedAt);
  const isUnread = useCallback((item: UpdateItem) => new Date(item.created_at).getTime() > seenAt, [seenAt]);
  const unreadCount = items.filter(isUnread).length;

  // Called when the panel closes: everything shown so far counts as seen.
  const markSeen = useCallback(() => {
    if (!userId || items.length === 0) return;
    const newest = Math.max(...items.map((item) => new Date(item.created_at).getTime()));
    if (newest > seenAt) {
      setSeenAt(newest);
      writeSeen(userId, newest);
    }
  }, [userId, items, seenAt]);

  // "Clear all": hides everything shown so far and removes the red dot.
  const clearAll = useCallback(() => {
    if (!userId || allItems.length === 0) return;
    const newest = Math.max(...allItems.map((item) => new Date(item.created_at).getTime()));
    setClearedAt(newest);
    setSeenAt((previous) => Math.max(previous, newest));
    try {
      window.localStorage.setItem(clearedKey(userId), String(newest));
      window.localStorage.setItem(storageKey(userId), String(Math.max(readSeen(userId), newest)));
    } catch {
      /* storage unavailable */
    }
  }, [userId, allItems]);

  return { items, unreadCount, isUnread, markSeen, clearAll };
}
