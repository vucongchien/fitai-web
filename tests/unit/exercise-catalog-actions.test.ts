import { beforeEach, describe, expect, it, vi } from "vitest";

import { EMPTY_FILTERS } from "@/features/exercise/domain/exercise";

const mockSearch = vi.fn();

vi.mock("@/features/exercise/api/search-repository", () => ({
  exerciseSearchRepository: { search: (...args: unknown[]) => mockSearch(...args) },
}));

describe("searchExercisesServerAction", () => {
  beforeEach(() => {
    mockSearch.mockReset();
  });

  it("asks the repository for the page that starts at the given offset", async () => {
    mockSearch.mockResolvedValue({ items: [], total: 873 });
    const { searchExercisesServerAction } =
      await import("@/features/exercise/server/catalog-actions");

    const page = await searchExercisesServerAction(EMPTY_FILTERS, 150);

    expect(mockSearch).toHaveBeenCalledWith(EMPTY_FILTERS, { offset: 150 });
    expect(page).toEqual({ items: [], total: 873 });
  });

  it("starts at the first page by default", async () => {
    mockSearch.mockResolvedValue({ items: [], total: 0 });
    const { searchExercisesServerAction } =
      await import("@/features/exercise/server/catalog-actions");

    await searchExercisesServerAction(EMPTY_FILTERS);

    expect(mockSearch).toHaveBeenCalledWith(EMPTY_FILTERS, { offset: 0 });
  });
});
