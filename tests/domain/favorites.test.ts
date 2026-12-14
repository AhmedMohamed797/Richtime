import { afterEach, describe, expect, it, vi } from "vitest";

import {
  FAVORITES_LIMIT,
  FAVORITES_LIMIT_MESSAGE,
  FAVORITES_STORAGE_KEY,
  clearFavoritesNotice,
  configureFavoritesStorage,
  getFavoriteIds,
  getFavoritesNotice,
  handleStorageEvent,
  isFavoriteId,
  normalizeFavoriteIds,
  parseFavoriteIds,
  readFavoriteIds,
  subscribeFavorites,
  toggleFavorite,
  writeFavoriteIds,
  type FavoritesStorageLike,
} from "../../src/lib/favorites";

type FakeStorage = FavoritesStorageLike & {
  data: Map<string, string>;
  getItem: ReturnType<typeof vi.fn>;
  setItem: ReturnType<typeof vi.fn>;
};

function fakeStorage(initial?: Record<string, string>): FakeStorage {
  const data = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    data,
    getItem: vi.fn((key: string) => data.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      data.set(key, value);
    }),
  };
}

function throwingStorage(): FavoritesStorageLike {
  return {
    getItem() {
      throw new Error("storage unavailable");
    },
    setItem() {
      throw new Error("storage unavailable");
    },
  };
}

function storedIds(storage: FakeStorage): string[] {
  return parseFavoriteIds(storage.data.get(FAVORITES_STORAGE_KEY) ?? null);
}

afterEach(() => {
  configureFavoritesStorage(undefined);
});

describe("favorites storage helpers", () => {
  it("keeps only unique non-empty string IDs up to the limit", () => {
    expect(
      normalizeFavoriteIds(["a", " a ", "b", "", "   ", 3, null, "b"]),
    ).toEqual(["a", "b"]);

    const many = Array.from({ length: 30 }, (_, index) => `p-${index}`);
    expect(normalizeFavoriteIds(many)).toHaveLength(FAVORITES_LIMIT);
    expect(normalizeFavoriteIds(many)[0]).toBe("p-0");
    expect(normalizeFavoriteIds(many)).not.toContain("p-20");
  });

  it("reads valid JSON and degrades malformed or non-array payloads to empty", () => {
    expect(parseFavoriteIds(JSON.stringify(["p-1", "p-1", "p-2"]))).toEqual([
      "p-1",
      "p-2",
    ]);
    expect(parseFavoriteIds("{not-json")).toEqual([]);
    expect(parseFavoriteIds('"p-1"')).toEqual([]);
    expect(parseFavoriteIds("42")).toEqual([]);
    expect(parseFavoriteIds(null)).toEqual([]);
  });

  it("persists a round trip without ever writing more than the limit", () => {
    const storage = fakeStorage();
    const ids = Array.from({ length: 25 }, (_, index) => `p-${index}`);

    expect(writeFavoriteIds(storage, ids)).toBe(true);
    expect(storedIds(storage)).toHaveLength(FAVORITES_LIMIT);
    expect(readFavoriteIds(storage)).toEqual(storedIds(storage));
  });

  it("keeps working when storage access throws", () => {
    const storage = throwingStorage();

    expect(readFavoriteIds(storage)).toEqual([]);
    expect(writeFavoriteIds(storage, ["p-1"])).toBe(false);

    configureFavoritesStorage(storage);
    expect(getFavoriteIds()).toEqual([]);
    expect(toggleFavorite("p-1")).toBe("added");
    expect(isFavoriteId("p-1")).toBe(true);
    expect(toggleFavorite("p-1")).toBe("removed");
  });

  it("treats a missing storage as an empty in-memory list", () => {
    configureFavoritesStorage(null);
    expect(getFavoriteIds()).toEqual([]);
    expect(toggleFavorite("p-1")).toBe("added");
    expect(getFavoriteIds()).toEqual(["p-1"]);
  });
});

describe("favorites store", () => {
  it("adds, removes and notifies subscribers", () => {
    const storage = fakeStorage();
    configureFavoritesStorage(storage);
    const listener = vi.fn();
    const unsubscribe = subscribeFavorites(listener);

    expect(toggleFavorite("p-1")).toBe("added");
    expect(listener).toHaveBeenCalledTimes(1);
    expect(storedIds(storage)).toEqual(["p-1"]);
    expect(getFavoritesNotice()).toBeNull();

    expect(toggleFavorite("p-1")).toBe("removed");
    expect(listener).toHaveBeenCalledTimes(2);
    expect(storedIds(storage)).toEqual([]);

    expect(toggleFavorite("   ")).toBe("ignored");
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
  });

  it("reports the limit with Arabic feedback and never evicts silently", () => {
    const storage = fakeStorage();
    configureFavoritesStorage(storage);
    const listener = vi.fn();
    const unsubscribe = subscribeFavorites(listener);

    for (let index = 0; index < FAVORITES_LIMIT; index += 1) {
      expect(toggleFavorite(`p-${index}`)).toBe("added");
    }
    const full = storedIds(storage);
    expect(full).toHaveLength(FAVORITES_LIMIT);

    expect(toggleFavorite("overflow")).toBe("limit");
    expect(getFavoriteIds()).toEqual(full);
    expect(storedIds(storage)).toEqual(full);
    expect(getFavoritesNotice()?.message).toBe(FAVORITES_LIMIT_MESSAGE);
    expect(getFavoritesNotice()?.message).toContain("الحد الأقصى");
    expect(listener).toHaveBeenCalled();

    clearFavoritesNotice();
    expect(getFavoritesNotice()).toBeNull();

    expect(toggleFavorite("p-0")).toBe("removed");
    expect(toggleFavorite("overflow")).toBe("added");
    expect(storedIds(storage)).toHaveLength(FAVORITES_LIMIT);
    unsubscribe();
  });

  it("repairs malformed storage on the next toggle", () => {
    const storage = fakeStorage({ [FAVORITES_STORAGE_KEY]: "{broken" });
    configureFavoritesStorage(storage);

    expect(getFavoriteIds()).toEqual([]);
    expect(toggleFavorite("p-1")).toBe("added");
    expect(storedIds(storage)).toEqual(["p-1"]);
  });

  it("applies cross-tab storage events and ignores unrelated keys", () => {
    const storage = fakeStorage();
    configureFavoritesStorage(storage);
    const listener = vi.fn();
    const unsubscribe = subscribeFavorites(listener);

    handleStorageEvent({
      key: FAVORITES_STORAGE_KEY,
      newValue: JSON.stringify(["p-3", "p-3", "p-4"]),
    });
    expect(getFavoriteIds()).toEqual(["p-3", "p-4"]);
    expect(listener).toHaveBeenCalledTimes(1);

    handleStorageEvent({ key: "richtime-theme", newValue: "dark" });
    expect(getFavoriteIds()).toEqual(["p-3", "p-4"]);
    expect(listener).toHaveBeenCalledTimes(1);

    handleStorageEvent({ key: FAVORITES_STORAGE_KEY, newValue: "{broken" });
    expect(getFavoriteIds()).toEqual([]);

    handleStorageEvent({ key: FAVORITES_STORAGE_KEY, newValue: null });
    expect(getFavoriteIds()).toEqual([]);
    unsubscribe();
  });

  it("keeps a stable snapshot reference until the state changes", () => {
    configureFavoritesStorage(fakeStorage());
    expect(getFavoriteIds()).toBe(getFavoriteIds());

    const before = getFavoriteIds();
    toggleFavorite("p-1");
    expect(getFavoriteIds()).not.toBe(before);
    expect(getFavoriteIds()).toBe(getFavoriteIds());
  });
});
