import { useSyncExternalStore } from "react";

export const FAVORITES_STORAGE_KEY = "richtime-favorites";
export const FAVORITES_LIMIT = 20;
export const FAVORITES_LIMIT_MESSAGE =
  "تم الوصول إلى الحد الأقصى للمفضلة (20 منتجًا). أزل منتجًا قبل إضافة منتج جديد.";

export type FavoritesStorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export type FavoriteToggleResult = "added" | "removed" | "limit" | "ignored";

export type FavoritesNotice = { id: number; message: string } | null;

export type FavoritesListener = () => void;

/** Keeps only non-empty unique string IDs, in first-seen order, capped at the limit. */
export function normalizeFavoriteIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const id = entry.trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
    if (ids.length >= FAVORITES_LIMIT) break;
  }
  return ids;
}

/** Malformed JSON and non-array payloads degrade to an empty list, never a crash. */
export function parseFavoriteIds(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    return normalizeFavoriteIds(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function readFavoriteIds(
  storage: FavoritesStorageLike | null | undefined,
): string[] {
  if (!storage) return [];
  try {
    return parseFavoriteIds(storage.getItem(FAVORITES_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function writeFavoriteIds(
  storage: FavoritesStorageLike | null | undefined,
  ids: string[],
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(
      FAVORITES_STORAGE_KEY,
      JSON.stringify(normalizeFavoriteIds(ids)),
    );
    return true;
  } catch {
    return false;
  }
}

let storageOverride: FavoritesStorageLike | null | undefined;
let cachedIds: string[] | null = null;
let notice: FavoritesNotice = null;
let noticeSequence = 0;
const listeners = new Set<FavoritesListener>();
let storageListenerAttached = false;

function resolveStorage(): FavoritesStorageLike | null {
  if (storageOverride !== undefined) return storageOverride;
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    // Restricted browser contexts can throw on localStorage access.
    return null;
  }
}

function notify(): void {
  for (const listener of [...listeners]) listener();
}

function loadIds(): string[] {
  if (cachedIds === null) cachedIds = readFavoriteIds(resolveStorage());
  return cachedIds;
}

function persistIds(): void {
  writeFavoriteIds(resolveStorage(), cachedIds ?? []);
}

function publishNotice(message: string | null): void {
  notice = message === null ? null : { id: ++noticeSequence, message };
}

/** Re-reads another tab's write; unrelated keys are ignored. */
export function handleStorageEvent(event: {
  key: string | null;
  newValue: string | null;
}): void {
  if (event.key !== null && event.key !== FAVORITES_STORAGE_KEY) return;
  cachedIds = parseFavoriteIds(event.newValue);
  if (cachedIds.length < FAVORITES_LIMIT) publishNotice(null);
  notify();
}

export function subscribeFavorites(listener: FavoritesListener): () => void {
  listeners.add(listener);
  if (!storageListenerAttached && typeof window !== "undefined") {
    try {
      window.addEventListener("storage", handleStorageEvent);
      storageListenerAttached = true;
    } catch {
      storageListenerAttached = false;
    }
  }
  return () => {
    listeners.delete(listener);
  };
}

export function getFavoriteIds(): string[] {
  return loadIds();
}

export function getFavoritesNotice(): FavoritesNotice {
  return notice;
}

export function clearFavoritesNotice(): void {
  if (notice === null) return;
  notice = null;
  notify();
}

export function isFavoriteId(id: string): boolean {
  return loadIds().includes(id);
}

export function toggleFavorite(id: string): FavoriteToggleResult {
  const productId = id.trim();
  if (!productId) return "ignored";
  const current = loadIds();
  if (current.includes(productId)) {
    cachedIds = current.filter((entry) => entry !== productId);
    persistIds();
    publishNotice(null);
    notify();
    return "removed";
  }
  if (current.length >= FAVORITES_LIMIT) {
    // Full list: report the limit instead of silently evicting an older ID.
    publishNotice(FAVORITES_LIMIT_MESSAGE);
    notify();
    return "limit";
  }
  cachedIds = [...current, productId];
  persistIds();
  publishNotice(null);
  notify();
  return "added";
}

/**
 * Overrides storage resolution (tests, restricted contexts). `undefined`
 * restores the default `window.localStorage` lookup and clears cached state.
 */
export function configureFavoritesStorage(
  storage: FavoritesStorageLike | null | undefined,
): void {
  storageOverride = storage;
  cachedIds = null;
  notice = null;
}

export function useFavorites() {
  const ids = useSyncExternalStore(
    subscribeFavorites,
    getFavoriteIds,
    getFavoriteIds,
  );
  const currentNotice = useSyncExternalStore(
    subscribeFavorites,
    getFavoritesNotice,
    getFavoritesNotice,
  );
  return {
    ids,
    notice: currentNotice,
    isFavorite: (id: string) => ids.includes(id),
    toggle: toggleFavorite,
    clearNotice: clearFavoritesNotice,
  };
}
