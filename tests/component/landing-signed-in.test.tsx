import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LandingHeader } from "@/features/landing/ui/landing-header";
import { TrialConsultSection } from "@/features/landing/ui/trial-consult-section";

describe("Landing page for a signed-in athlete", () => {
  it("the header greets them and opens the app instead of offering sign in", () => {
    render(<LandingHeader viewer={{ name: "Chien" }} />);
    expect(screen.queryByRole("link", { name: /sign in/i })).toBeNull();
    expect(screen.getByText(/hi, chien/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /open fitai/i })).toHaveAttribute("href", "/home");
  });

  it("the hero sends them to today and their roadmap, not to the login page", () => {
    render(<TrialConsultSection viewer={{ name: "" }} />);
    expect(screen.queryByRole("link", { name: /start 4-week trial/i })).toBeNull();
    expect(screen.getByRole("link", { name: /go to today/i })).toHaveAttribute("href", "/home");
    expect(screen.getByRole("link", { name: /open my roadmap/i })).toHaveAttribute(
      "href",
      "/roadmap",
    );
  });

  it("a visitor still sees sign in and the trial", () => {
    render(
      <>
        <LandingHeader viewer={null} />
        <TrialConsultSection viewer={null} />
      </>,
    );
    expect(screen.getByRole("link", { name: /sign in/i })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: /start 4-week trial/i })).toHaveAttribute(
      "href",
      "/login",
    );
  });
});
