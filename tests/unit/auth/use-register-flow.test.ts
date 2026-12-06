import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock("@/features/auth/model/use-auth-feedback", () => ({
  useAuthFeedbackText: () => (fb?: { code?: string } | null) => (fb?.code ? fb.code : null),
}));

const mockSendOtp = vi.fn();
const mockVerifyOtp = vi.fn();
const mockRegister = vi.fn();
vi.mock("@/features/auth/server/auth-actions", () => ({
  sendOtpAction: (...args: unknown[]) => mockSendOtp(...args),
  verifyOtpAction: (...args: unknown[]) => mockVerifyOtp(...args),
  registerAction: (...args: unknown[]) => mockRegister(...args),
}));

const mockCreateProfileImageUpload = vi.fn();
const mockUpdateIdentity = vi.fn();
vi.mock("@/features/profile/server/profile-actions", () => ({
  createProfileImageUploadServerAction: (...args: unknown[]) =>
    mockCreateProfileImageUpload(...args),
  updateIdentityServerAction: (...args: unknown[]) => mockUpdateIdentity(...args),
}));

const mockUploadImage = vi.fn();
vi.mock("@/shared/lib/upload-image", () => ({
  uploadImage: (...args: unknown[]) => mockUploadImage(...args),
}));

const mockMultiavatarToPngFile = vi.fn();
vi.mock("@/features/auth/model/use-multiavatar", () => ({
  multiavatarToPngFile: (...args: unknown[]) => mockMultiavatarToPngFile(...args),
}));

import { useRegisterFlow } from "@/features/auth/model/use-register-flow";

const fakeEvent = { preventDefault: vi.fn() } as unknown as React.FormEvent;

describe("useRegisterFlow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSendOtp.mockResolvedValue({
      success: true,
      data: { otpToken: "otp-tok", expiresInSeconds: 60 },
    });
    mockVerifyOtp.mockResolvedValue({
      success: true,
      data: { valid: true, registrationProof: "proof-123" },
    });
    mockRegister.mockResolvedValue({
      success: true,
      data: { redirectUrl: "/onboarding" },
    });
  });

  async function advanceToProfileStep() {
    const hook = renderHook(() => useRegisterFlow());
    act(() => {
      hook.result.current.setIdentifier("athlete@fitai.app");
    });
    await act(async () => {
      await hook.result.current.handleSendOtp();
    });
    await act(async () => {
      await hook.result.current.handleVerifyOtp("123456");
    });
    return hook;
  }

  it("rasterizes and uploads the default Multiavatar PNG when no custom photo is chosen", async () => {
    const generatedPng = new File(["png"], "avatar.png", { type: "image/png" });
    mockMultiavatarToPngFile.mockResolvedValueOnce(generatedPng);
    mockUploadImage.mockResolvedValueOnce({
      ok: true,
      url: "https://cdn.fitai.io/avatars/default.png",
    });
    mockUpdateIdentity.mockResolvedValueOnce({
      success: true,
      avatarUrl: "https://cdn.fitai.io/avatars/default.png",
      message: "ok",
    });

    const { result } = await advanceToProfileStep();

    await act(async () => {
      await result.current.handleProfileSubmit(fakeEvent, {
        fullName: "  Nguyen Minh Anh  ",
        password: "password123",
        avatarFile: null,
      });
    });

    expect(mockMultiavatarToPngFile).toHaveBeenCalledWith("Nguyen Minh Anh");
    expect(mockUploadImage).toHaveBeenCalledWith(generatedPng, expect.any(Function));
    expect(mockUpdateIdentity).toHaveBeenCalledWith({
      avatarUrl: "https://cdn.fitai.io/avatars/default.png",
    });
    expect(mockPush).toHaveBeenCalledWith("/onboarding");
  });

  it("uploads the user-picked photo directly without rasterizing Multiavatar", async () => {
    const customFile = new File(["jpg"], "me.jpg", { type: "image/jpeg" });
    mockUploadImage.mockResolvedValueOnce({
      ok: true,
      url: "https://cdn.fitai.io/avatars/custom.jpg",
    });
    mockUpdateIdentity.mockResolvedValueOnce({
      success: true,
      avatarUrl: "https://cdn.fitai.io/avatars/custom.jpg",
      message: "ok",
    });

    const { result } = await advanceToProfileStep();

    await act(async () => {
      await result.current.handleProfileSubmit(fakeEvent, {
        fullName: "Nguyen Minh Anh",
        password: "password123",
        avatarFile: customFile,
      });
    });

    expect(mockMultiavatarToPngFile).not.toHaveBeenCalled();
    expect(mockUploadImage).toHaveBeenCalledWith(customFile, expect.any(Function));
    expect(mockUpdateIdentity).toHaveBeenCalledWith({
      avatarUrl: "https://cdn.fitai.io/avatars/custom.jpg",
    });
    expect(mockPush).toHaveBeenCalledWith("/onboarding");
  });

  it("still redirects and logs a warning if default avatar upload fails", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const generatedPng = new File(["png"], "avatar.png", { type: "image/png" });
    mockMultiavatarToPngFile.mockResolvedValueOnce(generatedPng);
    mockUploadImage.mockResolvedValueOnce({ ok: false, error: "Storage unavailable" });

    const { result } = await advanceToProfileStep();

    await act(async () => {
      await result.current.handleProfileSubmit(fakeEvent, {
        fullName: "Nguyen Minh Anh",
        password: "password123",
        avatarFile: null,
      });
    });

    expect(mockUpdateIdentity).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith("/onboarding");
    warnSpy.mockRestore();
  });
});
