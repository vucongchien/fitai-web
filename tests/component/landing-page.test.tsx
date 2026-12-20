import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import LandingPage from "@/app/[locale]/page";

import { renderServerWithIntl } from "../support/intl";

vi.mock("next-intl/server", async () => (await import("../support/intl")).nextIntlServerMock);
vi.mock(
  "@/shared/i18n/client-provider",
  async () => (await import("../support/intl")).i18nClientProviderMock,
);
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@/features/landing/server/viewer-sections", async () => {
  const { LandingHeader } = await import("@/features/landing/ui/landing-header");
  const { TrialConsultActions } = await import("@/features/landing/ui/trial-consult-section");
  return {
    ViewerLandingHeader: async () => <LandingHeader viewer={null} />,
    ViewerTrialConsultActions: async () => <TrialConsultActions viewer={null} />,
  };
});

describe("LandingPage", () => {
  it("keeps both FITAI logos as non-draggable home links and ignores pointer hits on artwork", async () => {
    expect.hasAssertions();
    await renderServerWithIntl(LandingPage());
    const logos = screen.getAllByRole("link", { name: "FITAI home" });
    expect(logos).toHaveLength(2);
    for (const logo of logos) {
      expect(logo).toHaveAttribute("href", "/");
      expect(logo).toHaveAttribute("draggable", "false");
      expect(logo).toHaveClass("select-none", "cursor-default");
      expect(logo.querySelector("svg")).toHaveClass("pointer-events-none");
    }
    expect(screen.getByRole("img", { name: /FitAI waving mascot/i })).toHaveClass(
      "pointer-events-none",
      "select-none",
    );
  });

  it("renders a single hero h1 and primary CTAs", async () => {
    await renderServerWithIntl(LandingPage());
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent(/Ready for your 4-week plan\?/i);
    expect(
      screen.getAllByRole("link", {
        name: /Start training|Start your 4-week plan|Start 4-week trial/i,
      }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("link", { name: /Open Today view|Preview Today/i }).length,
    ).toBeGreaterThan(0);
  });

  it("renders compact user-group cards", async () => {
    await renderServerWithIntl(LandingPage());
    expect(screen.getByText("Beginners")).toBeTruthy();
    expect(screen.getByText("Fat Loss")).toBeTruthy();
    expect(screen.getByText("Muscle & Strength")).toBeTruthy();
    expect(screen.getByText("Busy Schedule")).toBeTruthy();
  });

  it("renders form assessment with exercise toggles", async () => {
    await renderServerWithIntl(LandingPage());
    expect(screen.getByRole("img", { name: /Squat biomechanical pose/i })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Push-up" }));
    expect(screen.getByRole("img", { name: /Push-up biomechanical pose/i })).toBeTruthy();
  });

  it("renders real Solo Match DuelVersusHud and Community FeedCard", async () => {
    await renderServerWithIntl(LandingPage());
    expect(screen.getByText("Train solo. Compete together.")).toBeTruthy();
    expect(screen.getByText("Minh K.")).toBeTruthy();
    expect(screen.getByText("Linh T.")).toBeTruthy();
    expect(screen.getByText("Lower & Squat Mechanics · Clean Form")).toBeTruthy();
    expect(screen.getByText(/1v1 demo/i)).toBeTruthy();
    expect(screen.getByText(/sample post/i)).toBeTruthy();
    expect(screen.getByText("24")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Like 24" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Comments 6" })).toBeEnabled();
  });

  it("renders interactive muscle map, PhotoComparisonSlider, and mascot 4-week CTA", async () => {
    await renderServerWithIntl(LandingPage());
    expect(screen.getByText("Track every muscle and milestone.")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Interactive human body muscle anatomy" })).toBeTruthy();
    expect(screen.getByText("Transformation Gallery")).toBeTruthy();
    for (const name of ["Before photo from Week 1", "After photo from Week 8"]) {
      const photo = screen.getByRole("img", { name });
      expect(photo).toHaveAttribute("srcset", expect.stringContaining("/_next/image"));
      expect(photo).toHaveAttribute("sizes");
    }
    const slider = screen.getByRole("slider", { name: "Before and after comparison slider" });
    fireEvent.change(slider, { target: { value: "75" } });
    expect(screen.getByAltText("Before photo from Week 1").parentElement).toHaveStyle({
      clipPath: "inset(0 25% 0 0)",
    });
    expect(screen.getByText("Ready for your 4-week plan?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Lose Fat" }));
    expect(screen.getByText(/fat-loss plan & high-protein meals/i)).toBeTruthy();
    expect(screen.queryByText(/1,850 kcal high-protein meals/i)).toBeNull();
  });
});
