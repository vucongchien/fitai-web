import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LandingKnowledgeFooter } from "@/features/lab/ui/landing-knowledge-footer";
import { AdaptiveRoadmapSection } from "@/features/landing/ui/adaptive-roadmap-section";
import { BodyEvidenceSection } from "@/features/landing/ui/body-evidence-section";
import { CommunitySoloSection } from "@/features/landing/ui/community-solo-section";
import { LandingHeader } from "@/features/landing/ui/landing-header";
import { MovementLabSection } from "@/features/landing/ui/movement-lab-section";
import { TrialConsultSection } from "@/features/landing/ui/trial-consult-section";

import enCommon from "../../messages/en/common.json";
import enLanding from "../../messages/en/landing.json";
import enSocial from "../../messages/en/social.json";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
}));

vi.mock("@/shared/i18n/server", () => ({
  getRequestLocale: vi.fn().mockResolvedValue("en"),
}));

const EN_MESSAGES = {
  common: enCommon,
  landing: enLanding,
  social: enSocial,
};

function renderWithIntl(ui: React.ReactElement) {
  return render(
    <NextIntlClientProvider locale="en" messages={EN_MESSAGES}>
      {ui}
    </NextIntlClientProvider>,
  );
}

afterEach(cleanup);

describe("LandingPage", () => {
  it("renders LandingHeader with nav links, auth actions, and VI | EN language toggle pill", async () => {
    renderWithIntl(await LandingHeader());

    expect(screen.getByRole("link", { name: "Movement Lab" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "4-Week Route" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Body Map" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Sign in" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Start training/i })).toBeTruthy();
    expect(screen.getByRole("group", { name: "Language" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "vi" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "en" })).toBeTruthy();
  });

  it("renders the mascot 4-week hero and primary CTAs", () => {
    renderWithIntl(<TrialConsultSection />);
    expect(
      screen.getByRole("heading", { level: 1, name: /Ready for your 4-week plan\?/i }),
    ).toBeTruthy();
    expect(screen.getByRole("img", { name: /FitAI waving mascot/i })).toBeTruthy();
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
    renderWithIntl(await AdaptiveRoadmapSection());
    expect(screen.getByText("Beginners")).toBeTruthy();
    expect(screen.getByText("Fat Loss")).toBeTruthy();
    expect(screen.getByText("Muscle & Strength")).toBeTruthy();
    expect(screen.getByText("Busy Schedule")).toBeTruthy();
  });

  it("renders form assessment with exercise toggles", () => {
    renderWithIntl(<MovementLabSection />);
    expect(screen.getByRole("img", { name: /Squat biomechanical pose/i })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Push-up" }));
    expect(screen.getByRole("img", { name: /Push-up biomechanical pose/i })).toBeTruthy();
  });

  it("renders real Solo Match DuelVersusHud and Community FeedCard", () => {
    renderWithIntl(<CommunitySoloSection />);
    expect(screen.getByText("Train solo. Compete together.")).toBeTruthy();
    expect(screen.getByText("Minh K.")).toBeTruthy();
    expect(screen.getByText("Linh T.")).toBeTruthy();
    expect(screen.getByText("Lower & Squat Mechanics · Clean Form")).toBeTruthy();
    expect(screen.getByText("24")).toBeTruthy();
  });

  it("renders interactive muscle map, PhotoComparisonSlider, and mascot 4-week CTA", () => {
    renderWithIntl(
      <>
        <TrialConsultSection />
        <BodyEvidenceSection />
      </>,
    );
    expect(screen.getByText("Track every muscle and milestone.")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Interactive human body muscle anatomy" })).toBeTruthy();
    expect(screen.getByText("Transformation Gallery")).toBeTruthy();
    expect(screen.getByText("Ready for your 4-week plan?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Lose Fat" }));
    expect(screen.getByText(/1,850 kcal high-protein meals/i)).toBeTruthy();
  });

  it("renders LandingKnowledgeFooter with FAQs and lab links", async () => {
    renderWithIntl(await LandingKnowledgeFooter());
    expect(screen.getByText("How FITAI works in practice")).toBeTruthy();
    expect(screen.getByText("What does FITAI include for free?")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Biomechanics Glossary" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Browse all 12 exercises/i })).toBeTruthy();
  });
});
