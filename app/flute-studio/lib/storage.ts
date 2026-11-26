"use client";

import { useCallback, useEffect, useState } from "react";

/* ─────────────────────────────────────────────────────────────────────────────
   A small typed layer over localStorage + a same-tab change event.

   One key, one hook, and every writer notifies every reader in the same tab.
   Only useRecents is left: usePersistentState and the star-era useSavedItems
   had no callers and were removed Nov 20.
   ───────────────────────────────────────────────────────────────────────────── */

const CHANGE_EVENT = "studio:store";

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function readIds(key: string): string[] {
  const saved: unknown = read<unknown>(key, []);
  return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string") : [];
}

function write<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode / quota — the in-memory state still updated by the caller */
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { key } }));
}

/**
 * Last-opened item ids for a namespace, most-recent first.
 *
 * Re-opening an item bumps it back to the front. `limit` is how many this
 * caller shows; the stored list always keeps up to KEEP_RECENTS, so a reader
 * recording with a small limit no longer cuts the list a longer view reads
 * (Nov 20: readers recorded with 6, so Home and My Studio, asking for 8 and 10,
 * never saw more than 6).
 */
const KEEP_RECENTS = 24;
export function useRecents(namespace: string, limit = 6) {
  const key = `cookie:${namespace}-recents`;
  const [ids, setIds] = useState<string[]>([]);

  useEffect(() => {
    // Only text ids: a damaged value (a number, a list of numbers) took Home down (Nov 26).
    const load = () => setIds(readIds(key).slice(0, limit));
    load();
    window.addEventListener(CHANGE_EVENT, load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener(CHANGE_EVENT, load);
      window.removeEventListener("storage", load);
    };
  }, [key, limit]);

  const record = useCallback(
    (id: string) => {
      const current = readIds(key);
      const next = [id, ...current.filter((x) => x !== id)].slice(0, KEEP_RECENTS);
      write(key, next);
    },
    [key],
  );

  return { ids, record };
}
