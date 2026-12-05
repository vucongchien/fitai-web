import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock("@/features/auth/model/use-auth-feedback", () => ({
  useAuthFeedbackText: () => (fb?: { code?: string } | null) => (fb?.code ? fb.code : undefined),
}));

const mockLoginWithPassword = vi.fn();
vi.mock("@/features/auth/server/auth-actions", () => ({
  loginWithPasswordAction: (...args: unknown[]) => mockLoginWithPassword(...args),
}));

const mockOpenOAuthPopup = vi.fn();
vi.mock("@/features/auth/ui/login-actions", () => ({
  openOAuthPopup: (...args: unknown[]) => mockOpenOAuthPopup(...args),
}));

import { useLoginFlow } from "@/features/auth/model/use-login-flow";

describe("useLoginFlow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("validates empty identifier and password on submit", async () => {
    const { result } = renderHook(() => useLoginFlow("", "/home"));

    await act(async () => {
      await result.current.handlePasswordSubmit({
        preventDefault: vi.fn(),
        currentTarget: { elements: { namedItem: () => null } },
      } as unknown as React.FormEvent<HTMLFormElement>);
    });

    expect(result.current.invalidFields.identifier).toBe("identifierMissing");
    expect(result.current.invalidFields.password).toBe("passwordMissing");
    expect(mockLoginWithPassword).not.toHaveBeenCalled();
  });

  it("logs in with valid credentials and redirects", async () => {
    mockLoginWithPassword.mockResolvedValueOnce({
      success: true,
      data: { redirectUrl: "/home" },
    });

    const { result } = renderHook(() => useLoginFlow("user@fitai.app", "/roadmap"));

    act(() => {
      result.current.setPassword("secret123");
    });

    await act(async () => {
      await result.current.handlePasswordSubmit({
        preventDefault: vi.fn(),
        currentTarget: { elements: { namedItem: () => null } },
      } as unknown as React.FormEvent<HTMLFormElement>);
    });

    expect(mockLoginWithPassword).toHaveBeenCalledWith("user@fitai.app", "secret123", "/roadmap");
    expect(mockPush).toHaveBeenCalledWith("/roadmap");
  });
});
