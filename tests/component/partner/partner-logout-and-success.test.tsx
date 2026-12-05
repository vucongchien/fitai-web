import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "../../support/intl";

const push = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));

const registerBrand = vi.fn();
vi.mock("@/features/partner/api/partner-brand-service", () => ({
  registerBrandAction: (input: unknown) => registerBrand(input),
}));

const toastSuccess = vi.fn();
vi.mock("@/shared/ui/toast", () => ({ toast: { success: (m: string) => toastSuccess(m) } }));

import { BrandRegisterForm } from "@/features/partner/ui/brand-register-form";
import { PartnerLogoutButton } from "@/features/partner/ui/partner-logout-button";

describe("Brand dashboard sign out", () => {
  beforeEach(() => vi.clearAllMocks());

  it("ends the session and returns to the partner sign-in", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);

    render(<PartnerLogoutButton />);
    fireEvent.click(screen.getByRole("button", { name: /log out/i }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/partner/login"));
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/logout", { method: "POST" });
    vi.unstubAllGlobals();
  });
});

describe("A submitted application is hard to miss", () => {
  beforeEach(() => vi.clearAllMocks());

  it("confirms with a toast and a focused status card", async () => {
    registerBrand.mockResolvedValue({ ok: true, message: "Application received." });
    renderWithIntl(<BrandRegisterForm isAuthenticated isBrandAccount={false} userName="Chien" />);

    fireEvent.change(screen.getByLabelText(/brand name/i), { target: { value: "FitGear" } });
    fireEvent.change(screen.getByLabelText(/brand overview/i), {
      target: { value: "Gym equipment distributor in Vietnam." },
    });
    fireEvent.change(screen.getByLabelText(/phone/i), { target: { value: "0901234567" } });
    fireEvent.change(screen.getByLabelText(/address/i), { target: { value: "123 Nguyen Hue" } });
    fireEvent.click(screen.getByRole("button", { name: /submit/i }));

    const card = await screen.findByRole("status");
    expect(card).toHaveTextContent(/application submitted/i);
    expect(card).toHaveTextContent(/what happens next/i);
    expect(card).toHaveFocus();
    expect(toastSuccess).toHaveBeenCalledWith("Brand Partner application submitted");
  });
});
