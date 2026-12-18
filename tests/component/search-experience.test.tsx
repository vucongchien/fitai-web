import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EMPTY_FILTERS, type ExerciseSummary } from "@/features/exercise/domain/exercise";
import { Equipment } from "@/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";

const mockReplace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace }),
  usePathname: () => "/exercises",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key} ${JSON.stringify(values)}` : key,
  useLocale: () => "en",
}));

const mockSearchAction = vi.fn();
vi.mock("@/features/exercise/server/catalog-actions", () => ({
  searchExercisesServerAction: (...args: unknown[]) => mockSearchAction(...args),
}));

import { SearchExperience } from "@/features/exercise/ui/search-experience";

const sampleExercises: ExerciseSummary[] = [
  {
    id: "ex-1",
    slug: "barbell-squat",
    name: "Barbell Squat",
    primaryMuscle: 1 as ExerciseSummary["primaryMuscle"],
    secondaryMuscles: [],
    category: 1 as ExerciseSummary["category"],
    equipment: Equipment.BARBELL,
    difficulty: 2 as ExerciseSummary["difficulty"],
    movementPattern: 1 as ExerciseSummary["movementPattern"],
    aiSupported: true,
    images: [],
    thumbnailUrl: "",
  },
  {
    id: "ex-2",
    slug: "push-up",
    name: "Push-up",
    primaryMuscle: 2 as ExerciseSummary["primaryMuscle"],
    secondaryMuscles: [],
    category: 1 as ExerciseSummary["category"],
    equipment: Equipment.BODYWEIGHT,
    difficulty: 1 as ExerciseSummary["difficulty"],
    movementPattern: 2 as ExerciseSummary["movementPattern"],
    aiSupported: false,
    images: [],
    thumbnailUrl: "",
  },
];

describe("SearchExperience", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders initial exercises and filters by search query", () => {
    render(<SearchExperience initialPage={{ items: sampleExercises, total: 2 }} />);

    expect(screen.getByText("Barbell Squat")).toBeInTheDocument();
    expect(screen.getByText("Push-up")).toBeInTheDocument();

    const input = screen.getByRole("searchbox");
    fireEvent.change(input, { target: { value: "Squat" } });

    expect(screen.getByText("Barbell Squat")).toBeInTheDocument();
    expect(screen.queryByText("Push-up")).not.toBeInTheDocument();
  });

  it("returns to the top of the results when the search changes", async () => {
    const scrollTo = vi.spyOn(globalThis, "scrollTo").mockImplementation(() => {});
    render(<SearchExperience initialPage={{ items: sampleExercises, total: 873 }} />);

    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "press" } });

    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
    expect(scrollTo).toHaveBeenCalledWith({ top: 0 });
    scrollTo.mockRestore();
  });

  it("counts the whole catalog, not just the rows loaded so far", () => {
    render(<SearchExperience initialPage={{ items: sampleExercises, total: 873 }} />);

    expect(screen.getByText('movementsCount {"shown":2,"total":873}')).toBeInTheDocument();
  });

  it("loads the next page of the current search from the server", async () => {
    const third = { ...sampleExercises[0], id: "ex-3", name: "Zercher Squat" };
    mockSearchAction.mockResolvedValue({ items: [third], total: 3 });
    render(<SearchExperience initialPage={{ items: sampleExercises, total: 3 }} />);

    fireEvent.click(screen.getByRole("button", { name: "actions.loadMore" }));

    await waitFor(() => {
      expect(screen.getByText("Zercher Squat")).toBeInTheDocument();
    });
    expect(mockSearchAction).toHaveBeenCalledExactlyOnceWith(EMPTY_FILTERS, 2);
    expect(screen.queryByRole("button", { name: "actions.loadMore" })).not.toBeInTheDocument();
  });

  it("offers to show every match in the filter panel, not just the loaded rows", () => {
    render(<SearchExperience initialPage={{ items: sampleExercises, total: 873 }} />);

    fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));

    expect(screen.getByRole("button", { name: /873/ })).toBeInTheDocument();
  });

  it("starts over when the server renders a new first page", async () => {
    const third = { ...sampleExercises[0], id: "ex-3", name: "Zercher Squat" };
    mockSearchAction.mockResolvedValue({ items: [third], total: 3 });
    const { rerender } = render(
      <SearchExperience initialPage={{ items: sampleExercises, total: 3 }} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "actions.loadMore" }));
    await waitFor(() => {
      expect(screen.getByText("Zercher Squat")).toBeInTheDocument();
    });

    rerender(<SearchExperience initialPage={{ items: [sampleExercises[1]], total: 1 }} />);

    expect(screen.getByText("Push-up")).toBeInTheDocument();
    expect(screen.queryByText("Zercher Squat")).not.toBeInTheDocument();
    expect(screen.queryByText("Barbell Squat")).not.toBeInTheDocument();
  });
});
