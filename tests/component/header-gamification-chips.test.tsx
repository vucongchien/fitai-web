import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HeaderGamificationChips } from "@/features/gamification/ui/header-gamification-chips";
import { TodayHeader } from "@/features/home/ui/today-header";
import { SidePanelProvider } from "@/shared/ui/side-panel/side-panel-context";

import { renderWithIntl } from "../support/intl";

describe("HeaderGamificationChips", () => {
  it("hides missing metrics independently and preserves real zeros", () => {
    const { rerender } = renderWithIntl(
      <HeaderGamificationChips
        streakDays={null}
        isActiveToday={false}
        coins={0}
        usePortal={false}
      />,
    );
    expect(screen.getByTitle("0 FitCoins")).toBeInTheDocument();
    expect(screen.queryByTitle(/days streak/)).toBeNull();
    rerender(
      <HeaderGamificationChips
        streakDays={0}
        isActiveToday={false}
        coins={null}
        usePortal={false}
      />,
    );
    expect(screen.getByTitle("0 days streak")).toBeInTheDocument();
    expect(screen.queryByTitle(/FitCoins/)).toBeNull();
  });
  it("renders inline when usePortal is false", () => {
    renderWithIntl(
      <HeaderGamificationChips streakDays={7} isActiveToday={true} coins={150} usePortal={false} />,
    );

    expect(screen.getByText("7")).toBeDefined();
    expect(screen.getByText("150")).toBeDefined();
    expect(screen.getByTitle("7 days streak")).toBeDefined();
    expect(screen.getByTitle("150 FitCoins")).toBeDefined();
  });

  it("shows a level chip when level progress is provided", () => {
    renderWithIntl(
      <HeaderGamificationChips
        streakDays={1}
        isActiveToday={true}
        coins={0}
        levelProgress={{ level: 7, totalXp: 900, xpToNextLevel: 100, progressPercent: 45 }}
        usePortal={false}
      />,
    );

    expect(screen.getByText("Lv.7")).toBeDefined();
    expect(screen.getByTitle("Level 7 · 45% to Level 8")).toBeDefined();
  });

  it("fills the header even when both mount in the same commit", () => {
    renderWithIntl(
      <SidePanelProvider>
        <TodayHeader />
        <HeaderGamificationChips streakDays={12} isActiveToday={false} coins={500} />
      </SidePanelProvider>,
    );

    const header = within(screen.getByRole("banner"));
    expect(header.getByTitle("12 days streak")).toBeDefined();
    expect(header.getByTitle("500 FitCoins")).toBeDefined();
  });

  it("follows the header when it is replaced", () => {
    const tree = (headerKey: string) => (
      <SidePanelProvider>
        <TodayHeader key={headerKey} />
        <HeaderGamificationChips streakDays={12} isActiveToday={false} coins={500} />
      </SidePanelProvider>
    );
    const { rerender } = renderWithIntl(tree("first"));
    rerender(tree("second"));

    expect(within(screen.getByRole("banner")).getByTitle("500 FitCoins")).toBeDefined();
  });

  it("renders nothing while no header is mounted", () => {
    renderWithIntl(<HeaderGamificationChips streakDays={12} isActiveToday={false} coins={500} />);

    expect(screen.queryByTitle("500 FitCoins")).toBeNull();
  });
});
