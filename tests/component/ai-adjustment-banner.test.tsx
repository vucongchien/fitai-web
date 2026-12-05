import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => "en",
}));

const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

vi.mock("@/features/roadmap/ui/ai-changes-modal", () => ({
  AIChangesModal: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <div data-testid="ai-changes-modal">Modal Open</div> : null,
}));

type MockCtx = { status: "in_progress" | "completed"; reason: string; muscleGroup?: string } | null;
let currentCtx: MockCtx = null;
const listeners = new Set<(ctx: MockCtx) => void>();

vi.mock("@/features/roadmap/model/ai-adjustment-store", () => ({
  getAIAdjustmentContext: () => currentCtx,
  subscribeAIAdjustment: (cb: (ctx: MockCtx) => void) => {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },
  startAIAdjustment: (ctx: { reason: string; muscleGroup?: string }) => {
    currentCtx = { status: "in_progress", ...ctx };
    listeners.forEach((cb) => cb(currentCtx));
  },
  completeAIAdjustment: () => {
    if (currentCtx) {
      currentCtx = { ...currentCtx, status: "completed" };
      listeners.forEach((cb) => cb(currentCtx));
    }
  },
  clearAIAdjustment: () => {
    currentCtx = null;
    listeners.forEach((cb) => cb(currentCtx));
  },
}));

import {
  clearAIAdjustment,
  completeAIAdjustment,
  startAIAdjustment,
} from "@/features/roadmap/model/ai-adjustment-store";
import { AIAdjustmentBanner } from "@/features/roadmap/ui/ai-adjustment-banner";

describe("AIAdjustmentBanner & useAIAdjustmentSync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearAIAdjustment();
  });

  it("renders nothing when no adjustment context is active", () => {
    const { container } = render(<AIAdjustmentBanner />);
    expect(container.firstChild).toBeNull();
  });

  it("renders in_progress state for injury_reported and transitions to completed", () => {
    render(<AIAdjustmentBanner />);

    act(() => {
      startAIAdjustment({
        reason: "injury_reported",
        muscleGroup: "Knee",
      });
    });

    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.getByText(/Protecting Knee/i)).toBeInTheDocument();

    act(() => {
      completeAIAdjustment();
    });

    expect(screen.getByText(/Roadmap Updated & Aligned/i)).toBeInTheDocument();
    expect(mockRefresh).toHaveBeenCalledTimes(1);

    const viewChangesBtn = screen.queryByRole("button", { name: /View Changes/i });
    if (viewChangesBtn) {
      fireEvent.click(viewChangesBtn);
      expect(screen.getByTestId("ai-changes-modal")).toBeInTheDocument();
    }
  });
});
