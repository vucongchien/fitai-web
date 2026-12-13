import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HeaderGamificationChips } from "@/features/gamification/ui/header-gamification-chips";

import { renderWithIntl } from "../support/intl";

describe("HeaderGamificationChips", () => {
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

  it("portals into target element when usePortal is true and target exists", () => {
    const target = document.createElement("div");
    target.id = "today-header-badges";
    document.body.appendChild(target);

    renderWithIntl(
      <HeaderGamificationChips
        streakDays={12}
        isActiveToday={false}
        coins={500}
        usePortal={true}
      />,
    );

    expect(target.querySelector("[title='12 days streak']")).not.toBeNull();
    expect(target.textContent).toContain("12");
    expect(target.textContent).toContain("500");

    document.body.removeChild(target);
  });
});
