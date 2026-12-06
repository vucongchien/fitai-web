import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ExerciseSummary } from "@/features/exercise/domain/exercise";
import { Equipment } from "@/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";

const mockReplace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace }),
  usePathname: () => "/exercises",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => "en",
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
    render(<SearchExperience initialExercises={sampleExercises} />);

    expect(screen.getByText("Barbell Squat")).toBeInTheDocument();
    expect(screen.getByText("Push-up")).toBeInTheDocument();

    const input = screen.getByRole("searchbox");
    fireEvent.change(input, { target: { value: "Squat" } });

    expect(screen.getByText("Barbell Squat")).toBeInTheDocument();
    expect(screen.queryByText("Push-up")).not.toBeInTheDocument();
  });
});
