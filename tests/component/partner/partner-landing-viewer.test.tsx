import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "../../support/intl";

const registerBrand = vi.fn();
vi.mock("@/features/partner/api/partner-brand-service", () => ({
  registerBrandAction: (input: unknown) => registerBrand(input),
}));

import { PartnerLanding } from "@/features/partner/ui/partner-landing";

function fillAndSubmit() {
  fireEvent.change(screen.getByLabelText(/brand name/i), { target: { value: "FitGear" } });
  fireEvent.change(screen.getByLabelText(/brand overview/i), {
    target: { value: "Gym equipment distributor in Vietnam." },
  });
  fireEvent.change(screen.getByLabelText(/phone/i), { target: { value: "0901234567" } });
  fireEvent.change(screen.getByLabelText(/address/i), { target: { value: "123 Nguyen Hue" } });
  fireEvent.click(screen.getByRole("button", { name: /submit/i }));
}

describe("Partner portal knows who is looking", () => {
  beforeEach(() => vi.clearAllMocks());

  it("a signed-in member sees their account in the header and a way back to the app", () => {
    renderWithIntl(<PartnerLanding isAuthenticated isBrandAccount={false} userName="Chien" />);
    const header = screen.getByRole("banner");
    expect(header).toHaveTextContent(/signed in as chien/i);
    expect(screen.getByRole("link", { name: /back to fitai/i })).toHaveAttribute("href", "/home");
  });

  it("a visitor can sign in from the header", () => {
    renderWithIntl(<PartnerLanding isAuthenticated={false} isBrandAccount={false} />);
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("link", { name: /partner sign in/i })).toHaveAttribute(
      "href",
      "/partner/login",
    );
    expect(screen.getByRole("banner")).not.toHaveTextContent(/signed in as/i);
  });

  it("a second application shows that the first one is under review", async () => {
    registerBrand.mockResolvedValue({ ok: false, reason: "pending", error: "pending" });
    renderWithIntl(<PartnerLanding isAuthenticated isBrandAccount={false} userName="Chien" />);
    fillAndSubmit();
    await waitFor(() => expect(screen.getByText(/application under review/i)).toBeInTheDocument());
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("an account approved since sign-in opens the dashboard without signing in again", async () => {
    registerBrand.mockResolvedValue({ ok: false, reason: "already_brand", error: "brand" });
    renderWithIntl(<PartnerLanding isAuthenticated isBrandAccount={false} userName="Chien" />);
    fillAndSubmit();
    await waitFor(() => expect(screen.getByText(/already approved/i)).toBeInTheDocument());
    expect(screen.getByRole("link", { name: /open brand dashboard/i })).toHaveAttribute(
      "href",
      "/partner/dashboard?approved=1",
    );
  });
});
