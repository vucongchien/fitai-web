import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockPush = vi.fn();
const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, refresh: mockRefresh }),
}));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock("@/features/auth/model/use-auth-feedback", () => ({
  useAuthFeedbackText: () => (fb?: { code?: string } | null) => (fb?.code ? fb.code : undefined),
}));

const mockAdminLoginAction = vi.fn();
vi.mock("@/features/auth/server/auth-actions", () => ({
  adminLoginAction: (...args: unknown[]) => mockAdminLoginAction(...args),
}));

import { AdminLoginForm } from "@/features/admin/ui/admin-login-form";

describe("AdminLoginForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows validation feedback when submitting empty email and password", async () => {
    render(<AdminLoginForm />);

    const form = screen.getByRole("button", { name: /adminLogin/i }).closest("form")!;
    fireEvent.submit(form);

    await waitFor(() => {
      expect(screen.getByText(/adminEmailInvalid/)).toBeInTheDocument();
      expect(screen.getByText(/passwordMissing/)).toBeInTheDocument();
    });
    expect(mockAdminLoginAction).not.toHaveBeenCalled();
  });

  it("submits valid credentials and redirects on success", async () => {
    mockAdminLoginAction.mockResolvedValueOnce({
      success: true,
      data: { redirectUrl: "/admin/dashboard" },
    });

    const { container } = render(<AdminLoginForm redirectTo="/admin/dashboard" />);

    fireEvent.change(container.querySelector('input[name="email"]')!, {
      target: { value: "admin@fitai.app" },
    });
    fireEvent.change(container.querySelector('input[name="password"]')!, {
      target: { value: "secret123" },
    });

    const form = screen.getByRole("button", { name: /adminLogin/i }).closest("form")!;
    fireEvent.submit(form);

    await waitFor(() => {
      expect(mockAdminLoginAction).toHaveBeenCalledWith(
        "admin@fitai.app",
        "secret123",
        "/admin/dashboard",
      );
      expect(mockPush).toHaveBeenCalledWith("/admin/dashboard");
      expect(mockRefresh).toHaveBeenCalled();
    });
  });

  it("shows error feedback when adminLoginAction rejects", async () => {
    mockAdminLoginAction.mockRejectedValueOnce(new Error("network"));

    const { container } = render(<AdminLoginForm />);

    fireEvent.change(container.querySelector('input[name="email"]')!, {
      target: { value: "admin@fitai.app" },
    });
    fireEvent.change(container.querySelector('input[name="password"]')!, {
      target: { value: "secret123" },
    });

    const form = screen.getByRole("button", { name: /adminLogin/i }).closest("form")!;
    fireEvent.submit(form);

    await waitFor(() => {
      expect(screen.getByText("adminUnexpected")).toBeInTheDocument();
    });
  });
});
