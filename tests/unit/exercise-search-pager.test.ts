import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  EMPTY_FILTERS,
  type ExerciseFilters,
  type ExercisePage,
  type ExerciseSummary,
} from "@/features/exercise/domain/exercise";
import { ExerciseSearchPager } from "@/features/exercise/model/exercise-search-pager";

function exercise(id: string): ExerciseSummary {
  return { id, name: id } as ExerciseSummary;
}

function ids(prefix: string, from: number, count: number): ExerciseSummary[] {
  return Array.from({ length: count }, (_, i) => exercise(`${prefix}-${from + i}`));
}

/** A fetch whose responses the test resolves by hand, in any order. */
function manualFetch() {
  const calls: {
    filters: ExerciseFilters;
    offset: number;
    resolve: (page: ExercisePage) => void;
    reject: (error: Error) => void;
  }[] = [];
  const fetchPage = vi.fn(
    (filters: ExerciseFilters, offset: number) =>
      new Promise<ExercisePage>((resolve, reject) => {
        calls.push({ filters, offset, resolve, reject });
      }),
  );
  return { fetchPage, calls };
}

const SQUAT: ExerciseFilters = { ...EMPTY_FILTERS, q: "squat" };

describe("ExerciseSearchPager", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("drops a row the next page repeats after the list shifted", async () => {
    const { fetchPage, calls } = manualFetch();
    const pager = new ExerciseSearchPager(fetchPage, {
      filters: EMPTY_FILTERS,
      page: { items: ids("ex", 0, 50), total: 150 },
    });

    // An exercise approved mid-browse sorts first, so ex-49 slides onto page two.
    pager.loadMore();
    calls[0].resolve({ items: ids("ex", 49, 50), total: 150 });
    await Promise.resolve();

    const shown = pager.getSnapshot().items.map((e) => e.id);
    expect(new Set(shown).size).toBe(shown.length);
    expect(shown).toHaveLength(99);
  });

  it("pages on by the rows served, not the rows kept", async () => {
    const { fetchPage, calls } = manualFetch();
    const pager = new ExerciseSearchPager(fetchPage, {
      filters: EMPTY_FILTERS,
      page: { items: ids("ex", 0, 50), total: 150 },
    });

    pager.loadMore();
    calls[0].resolve({ items: ids("ex", 49, 50), total: 150 });
    await Promise.resolve();
    pager.loadMore();

    // Offset 99 would ask again for the row already shown at the end of page two.
    expect(calls[1].offset).toBe(100);
  });

  it("stops once the server has served every row, even after dropping a repeat", async () => {
    const { fetchPage, calls } = manualFetch();
    const pager = new ExerciseSearchPager(fetchPage, {
      filters: EMPTY_FILTERS,
      page: { items: ids("ex", 0, 50), total: 100 },
    });

    pager.loadMore();
    calls[0].resolve({ items: ids("ex", 49, 50), total: 100 });
    await Promise.resolve();

    expect(pager.getSnapshot().hasMore).toBe(false);
  });

  it("cancel drops in-flight work but keeps the list on screen", async () => {
    const { fetchPage, calls } = manualFetch();
    const pager = new ExerciseSearchPager(fetchPage, {
      filters: EMPTY_FILTERS,
      page: { items: ids("ex", 0, 50), total: 120 },
    });

    pager.loadMore();
    pager.cancel();
    calls[0].resolve({ items: ids("late", 0, 50), total: 120 });
    await Promise.resolve();

    const state = pager.getSnapshot();
    expect(state.items.map((e) => e.id)).toEqual(ids("ex", 0, 50).map((e) => e.id));
    expect(state.isLoadingMore).toBe(false);
    expect(state.hasMore).toBe(true);
  });

  it("cancel stops a debounced search from firing", () => {
    const { fetchPage } = manualFetch();
    const pager = new ExerciseSearchPager(fetchPage);

    pager.search(SQUAT, { debounceMs: 250 });
    pager.cancel();
    vi.advanceTimersByTime(500);

    expect(fetchPage).not.toHaveBeenCalled();
    expect(pager.getSnapshot().isLoading).toBe(false);
  });

  it("starts from a server-rendered first page and knows more pages exist", () => {
    const { fetchPage } = manualFetch();
    const pager = new ExerciseSearchPager(fetchPage, {
      filters: EMPTY_FILTERS,
      page: { items: ids("ex", 0, 50), total: 873 },
    });

    const state = pager.getSnapshot();
    expect(state.items).toHaveLength(50);
    expect(state.total).toBe(873);
    expect(state.hasMore).toBe(true);
    expect(state.hasLoaded).toBe(true);
    expect(fetchPage).not.toHaveBeenCalled();
  });

  it("loads the next page from where the list ends and appends it", async () => {
    const { fetchPage, calls } = manualFetch();
    const pager = new ExerciseSearchPager(fetchPage, {
      filters: SQUAT,
      page: { items: ids("ex", 0, 50), total: 120 },
    });

    pager.loadMore();
    expect(pager.getSnapshot().isLoadingMore).toBe(true);
    calls[0].resolve({ items: ids("ex", 50, 50), total: 120 });
    await vi.runAllTimersAsync();

    expect(calls[0]).toMatchObject({ filters: SQUAT, offset: 50 });
    const state = pager.getSnapshot();
    expect(state.items.map((e) => e.id)).toEqual(ids("ex", 0, 100).map((e) => e.id));
    expect(state.isLoadingMore).toBe(false);
    expect(state.hasMore).toBe(true);
  });

  it("reaches every match of a catalog larger than one page", async () => {
    const catalog = ids("ex", 0, 873);
    const fetchPage = vi.fn(async (_filters: ExerciseFilters, offset: number) => ({
      items: catalog.slice(offset, offset + 50),
      total: catalog.length,
    }));
    const pager = new ExerciseSearchPager(fetchPage);

    pager.search(EMPTY_FILTERS);
    await vi.runAllTimersAsync();
    while (pager.getSnapshot().hasMore) {
      pager.loadMore();
      await vi.runAllTimersAsync();
    }

    const state = pager.getSnapshot();
    expect(state.items).toHaveLength(873);
    expect(new Set(state.items.map((e) => e.id)).size).toBe(873);
    expect(state.items.at(-1)?.id).toBe("ex-872");
  });

  it("ignores loadMore while a page is in flight or nothing is left", async () => {
    const { fetchPage, calls } = manualFetch();
    const pager = new ExerciseSearchPager(fetchPage, {
      filters: EMPTY_FILTERS,
      page: { items: ids("ex", 0, 50), total: 60 },
    });

    pager.loadMore();
    pager.loadMore();
    expect(fetchPage).toHaveBeenCalledTimes(1);

    calls[0].resolve({ items: ids("ex", 50, 10), total: 60 });
    await vi.runAllTimersAsync();
    expect(pager.getSnapshot().hasMore).toBe(false);

    pager.loadMore();
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it("a new search starts over from the first page", async () => {
    const { fetchPage, calls } = manualFetch();
    const pager = new ExerciseSearchPager(fetchPage, {
      filters: EMPTY_FILTERS,
      page: { items: ids("ex", 0, 50), total: 873 },
    });

    pager.search(SQUAT);
    expect(calls[0]).toMatchObject({ filters: SQUAT, offset: 0 });
    calls[0].resolve({ items: ids("squat", 0, 3), total: 3 });
    await vi.runAllTimersAsync();

    const state = pager.getSnapshot();
    expect(state.filters).toEqual(SQUAT);
    expect(state.items.map((e) => e.id)).toEqual(["squat-0", "squat-1", "squat-2"]);
    expect(state.total).toBe(3);
    expect(state.hasMore).toBe(false);
  });

  it("drops a next page that arrives after the filters changed", async () => {
    const { fetchPage, calls } = manualFetch();
    const pager = new ExerciseSearchPager(fetchPage, {
      filters: EMPTY_FILTERS,
      page: { items: ids("ex", 0, 50), total: 873 },
    });

    pager.loadMore(); // page 2 of the unfiltered catalog
    pager.search(SQUAT);
    calls[1].resolve({ items: ids("squat", 0, 2), total: 2 });
    await vi.runAllTimersAsync();
    calls[0].resolve({ items: ids("ex", 50, 50), total: 873 });
    await vi.runAllTimersAsync();

    const state = pager.getSnapshot();
    expect(state.items.map((e) => e.id)).toEqual(["squat-0", "squat-1"]);
    expect(state.total).toBe(2);
    expect(state.isLoadingMore).toBe(false);
  });

  it("keeps only the latest search when responses arrive out of order", async () => {
    const { fetchPage, calls } = manualFetch();
    const pager = new ExerciseSearchPager(fetchPage);

    pager.search({ ...EMPTY_FILTERS, q: "sq" });
    pager.search(SQUAT);
    calls[1].resolve({ items: ids("squat", 0, 1), total: 1 });
    await vi.runAllTimersAsync();
    calls[0].resolve({ items: ids("sq", 0, 9), total: 9 });
    await vi.runAllTimersAsync();

    expect(pager.getSnapshot().items.map((e) => e.id)).toEqual(["squat-0"]);
    expect(pager.getSnapshot().isLoading).toBe(false);
  });

  it("debounces typing into one request with the last filters", async () => {
    const { fetchPage } = manualFetch();
    const pager = new ExerciseSearchPager(fetchPage);

    pager.search({ ...EMPTY_FILTERS, q: "s" }, { debounceMs: 250 });
    pager.search({ ...EMPTY_FILTERS, q: "sq" }, { debounceMs: 250 });
    pager.search(SQUAT, { debounceMs: 250 });
    expect(pager.getSnapshot().filters).toEqual(SQUAT);
    expect(fetchPage).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(250);

    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(fetchPage).toHaveBeenCalledWith(SQUAT, 0);
  });

  it("keeps the list it has while the next search is pending", () => {
    const { fetchPage } = manualFetch();
    const pager = new ExerciseSearchPager(fetchPage, {
      filters: EMPTY_FILTERS,
      page: { items: ids("ex", 0, 50), total: 873 },
    });

    pager.search(SQUAT, { debounceMs: 250 });

    expect(pager.getSnapshot().items).toHaveLength(50);
    expect(pager.getSnapshot().isLoading).toBe(true);
  });

  it("reports a failed search and clears the stale list", async () => {
    const { fetchPage, calls } = manualFetch();
    const pager = new ExerciseSearchPager(fetchPage, {
      filters: EMPTY_FILTERS,
      page: { items: ids("ex", 0, 50), total: 873 },
    });

    pager.search(SQUAT);
    calls[0].reject(new Error("down"));
    await vi.runAllTimersAsync();

    const state = pager.getSnapshot();
    expect(state.error).toBe(true);
    expect(state.items).toEqual([]);
    expect(state.isLoading).toBe(false);
  });

  it("keeps loaded rows when a next page fails, and can retry it", async () => {
    const { fetchPage, calls } = manualFetch();
    const pager = new ExerciseSearchPager(fetchPage, {
      filters: EMPTY_FILTERS,
      page: { items: ids("ex", 0, 50), total: 873 },
    });

    pager.loadMore();
    calls[0].reject(new Error("down"));
    await vi.runAllTimersAsync();

    let state = pager.getSnapshot();
    expect(state.items).toHaveLength(50);
    expect(state.loadMoreError).toBe(true);
    expect(state.hasMore).toBe(true);

    pager.loadMore();
    expect(calls[1].offset).toBe(50);
    calls[1].resolve({ items: ids("ex", 50, 50), total: 873 });
    await vi.runAllTimersAsync();
    state = pager.getSnapshot();
    expect(state.items).toHaveLength(100);
    expect(state.loadMoreError).toBe(false);
  });

  it("stops offering more pages when the server returns an empty page", async () => {
    const { fetchPage, calls } = manualFetch();
    const pager = new ExerciseSearchPager(fetchPage, {
      filters: EMPTY_FILTERS,
      page: { items: ids("ex", 0, 50), total: 873 },
    });

    pager.loadMore();
    calls[0].resolve({ items: [], total: 873 }); // rows archived while browsing
    await vi.runAllTimersAsync();

    expect(pager.getSnapshot().hasMore).toBe(false);
  });

  it("notifies subscribers on every change and publishes a new snapshot", async () => {
    const { fetchPage, calls } = manualFetch();
    const pager = new ExerciseSearchPager(fetchPage);
    const listener = vi.fn();
    pager.subscribe(listener);
    const before = pager.getSnapshot();

    pager.search(SQUAT);
    calls[0].resolve({ items: ids("squat", 0, 1), total: 1 });
    await vi.runAllTimersAsync();

    expect(listener).toHaveBeenCalled();
    expect(pager.getSnapshot()).not.toBe(before);
  });

  it("show puts a known page back without fetching and drops pages in flight", async () => {
    const { fetchPage, calls } = manualFetch();
    const first = { items: ids("ex", 0, 50), total: 873 };
    const pager = new ExerciseSearchPager(fetchPage, { filters: EMPTY_FILTERS, page: first });

    pager.search(SQUAT, { debounceMs: 250 });
    await vi.advanceTimersByTimeAsync(250);
    pager.show(EMPTY_FILTERS, first);
    calls[0].resolve({ items: ids("squat", 0, 1), total: 1 });
    await vi.runAllTimersAsync();

    const state = pager.getSnapshot();
    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(state.filters).toEqual(EMPTY_FILTERS);
    expect(state.items).toHaveLength(50);
    expect(state.hasMore).toBe(true);
    expect(state.isLoading).toBe(false);
  });

  it("reset cancels pending work and returns to the empty state", async () => {
    const { fetchPage, calls } = manualFetch();
    const pager = new ExerciseSearchPager(fetchPage);

    pager.search(SQUAT);
    pager.reset();
    calls[0].resolve({ items: ids("squat", 0, 1), total: 1 });
    await vi.runAllTimersAsync();

    const state = pager.getSnapshot();
    expect(state.items).toEqual([]);
    expect(state.hasLoaded).toBe(false);
    expect(state.isLoading).toBe(false);
  });
});
