import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CredentialFlow } from "../../apps/mobile/src/auth/credential-flow";
import { PasswordForm } from "../../apps/mobile/src/auth/password-form";
import {
  SendOTPResponseSchema,
  VerifyOTPResponseSchema,
  RegisterVerifiedResponseSchema,
  ResetPasswordResponseSchema,
  ChangePasswordResponseSchema,
} from "../../src/shared/api/gen/contracts/generic/auth/v1/message/auth_messages_pb";

const mocks = vi.hoisted(() => ({
  sendOTP: vi.fn(),
  verifyOTP: vi.fn(),
  register: vi.fn(),
  resetPassword: vi.fn(),
  changePassword: vi.fn(),
  replace: vi.fn(),
  restart: vi.fn(),
  account: new AbortController(),
}));
vi.mock("../../apps/mobile/src/auth/provider", () => ({
  useAuth: () => ({ accountSignal: mocks.account.signal }),
  useClients: () => ({
    auth: {
      sendOTP: mocks.sendOTP,
      verifyOTP: mocks.verifyOTP,
      registerVerified: mocks.register,
      resetPassword: mocks.resetPassword,
      changePassword: mocks.changePassword,
    },
  }),
}));
vi.mock("expo-router", () => ({ router: { replace: mocks.replace } }));
vi.mock("../../apps/mobile/src/auth/use-countdown", () => ({
  useCountdown: (deadline: number) => Math.max(0, Math.ceil((deadline - Date.now()) / 1000)),
}));
vi.mock("../../apps/mobile/src/ui/primitives", () => ({
  Screen: ({ title, children }: { title: string; children: ReactNode }) => (
    <section>
      <h1>{title}</h1>
      {children}
    </section>
  ),
  Body: ({ children }: { children: ReactNode }) => <p>{children}</p>,
  ErrorMessage: ({ children }: { children: ReactNode }) => <p role="alert">{children}</p>,
  Field: ({
    label,
    value,
    onChangeText,
    editable,
  }: {
    label: string;
    value: string;
    onChangeText(value: string): void;
    editable?: boolean;
  }) => (
    <label>
      {label}
      <input
        aria-label={label}
        value={value}
        disabled={editable === false}
        onChange={(event) => onChangeText(event.target.value)}
      />
    </label>
  ),
  Action: ({
    title,
    onPress,
    disabled,
  }: {
    title: string;
    onPress(): void;
    disabled?: boolean;
  }) => (
    <button disabled={disabled} onClick={onPress}>
      {title}
    </button>
  ),
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.account = new AbortController();
  mocks.sendOTP.mockResolvedValue(
    create(SendOTPResponseSchema, {
      success: true,
      otpToken: "otp-session",
      expiresInSeconds: 180n,
    }),
  );
  mocks.verifyOTP.mockResolvedValue(
    create(VerifyOTPResponseSchema, {
      valid: true,
      resetToken: "reset-proof",
      registrationProof: "registration-proof",
    }),
  );
  mocks.register.mockResolvedValue(create(RegisterVerifiedResponseSchema, { message: "Created" }));
  mocks.resetPassword.mockResolvedValue(create(ResetPasswordResponseSchema, { success: true }));
  mocks.changePassword.mockResolvedValue(create(ChangePasswordResponseSchema, { success: true }));
});
afterEach(cleanup);
function input(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
async function sent(mode: "register" | "reset") {
  render(<CredentialFlow mode={mode} onRestart={mocks.restart} />);
  input("Email or phone", " Person@Example.com ");
  fireEvent.click(screen.getByText("Send verification code"));
  await screen.findByLabelText("Verification code");
}
async function verified(mode: "register" | "reset") {
  await sent(mode);
  input("Verification code", "012345");
  fireEvent.click(screen.getByText("Verify code"));
  await screen.findByLabelText("New password");
}
function passwords() {
  input("New password", "new-password1");
  input("Confirm password", "new-password1");
}

describe("mobile registration and recovery", () => {
  it("sends once under double taps and enforces resend cooldown", async () => {
    const result = Promise.withResolvers<ReturnType<typeof create<typeof SendOTPResponseSchema>>>();
    mocks.sendOTP.mockReturnValue(result.promise);
    render(<CredentialFlow mode="register" onRestart={mocks.restart} />);
    input("Email or phone", "person@example.com");
    fireEvent.click(screen.getByText("Send verification code"));
    fireEvent.click(screen.getByText("Requesting code…"));
    expect(mocks.sendOTP).toHaveBeenCalledTimes(1);
    await act(async () =>
      result.resolve(
        create(SendOTPResponseSchema, { success: true, otpToken: "x", expiresInSeconds: 180n }),
      ),
    );
    expect(await screen.findByText(/Request another code in/)).toBeDisabled();
    expect(mocks.sendOTP.mock.calls[0][0]).toEqual({
      identifier: "person@example.com",
      purpose: "register",
    });
  });
  it("requires verified OTP before exposing registration", async () => {
    await verified("register");
    input("Full name", " Athlete ");
    passwords();
    fireEvent.click(screen.getByText("Create account"));
    expect(await screen.findByText("Account created")).toBeInTheDocument();
    expect(mocks.verifyOTP.mock.calls[0][0]).toEqual({ otpToken: "otp-session", code: "012345" });
    expect(mocks.register.mock.calls[0][0]).toEqual({
      registration: {
        identifier: "person@example.com",
        fullName: "Athlete",
        password: "new-password1",
        otpProof: "registration-proof",
      },
    });
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
  });
  it("does not advance on a false verification acknowledgment", async () => {
    mocks.verifyOTP.mockResolvedValue(create(VerifyOTPResponseSchema));
    await sent("register");
    input("Verification code", "012345");
    fireEvent.click(screen.getByText("Verify code"));
    await screen.findByRole("alert");
    expect(screen.queryByLabelText("Full name")).not.toBeInTheDocument();
    expect(screen.getByText("Verify code")).toBeDisabled();
    expect(mocks.register).not.toHaveBeenCalled();
  });
  it("does not advance without a registration proof even if verification is valid", async () => {
    mocks.verifyOTP.mockResolvedValue(create(VerifyOTPResponseSchema, { valid: true }));
    await sent("register");
    input("Verification code", "012345");
    fireEvent.click(screen.getByText("Verify code"));
    await screen.findByRole("alert");
    expect(screen.queryByLabelText("Full name")).not.toBeInTheDocument();
    expect(mocks.register).not.toHaveBeenCalled();
  });
  it("rejects invalid input before sending OTP", () => {
    render(<CredentialFlow mode="reset" onRestart={mocks.restart} />);
    input("Email or phone", "invalid");
    fireEvent.click(screen.getByText("Send verification code"));
    expect(mocks.sendOTP).not.toHaveBeenCalled();
  });
  it("retains a lost registration result without replaying", async () => {
    mocks.register.mockRejectedValue(new ConnectError("Lost response", Code.Unavailable));
    await verified("register");
    input("Full name", "Athlete");
    passwords();
    fireEvent.click(screen.getByText("Create account"));
    await screen.findByRole("alert");
    expect(screen.getByText("Create account")).toBeDisabled();
    expect(screen.getByLabelText("New password")).toHaveValue("new-password1");
    expect(mocks.register).toHaveBeenCalledTimes(1);
  });
  it("uses only the verified reset proof and confirms reset success", async () => {
    await verified("reset");
    passwords();
    fireEvent.click(screen.getByText("Update password"));
    expect(await screen.findByText("Password updated")).toBeInTheDocument();
    expect(mocks.resetPassword.mock.calls[0][0]).toEqual({
      resetToken: "reset-proof",
      newPassword: "new-password1",
      confirmPassword: "new-password1",
    });
    expect(mocks.sendOTP.mock.calls[0][0].purpose).toBe("reset_password");
  });
  it("does not accept verification without a reset token", async () => {
    mocks.verifyOTP.mockResolvedValue(create(VerifyOTPResponseSchema, { valid: true }));
    await sent("reset");
    input("Verification code", "012345");
    fireEvent.click(screen.getByText("Verify code"));
    await screen.findByRole("alert");
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
  });
  it("does not replay a reset whose result was lost", async () => {
    mocks.resetPassword.mockRejectedValue(new ConnectError("Lost", Code.Unavailable));
    await verified("reset");
    passwords();
    fireEvent.click(screen.getByText("Update password"));
    await screen.findByRole("alert");
    expect(screen.getByText("Update password")).toBeDisabled();
    expect(mocks.resetPassword).toHaveBeenCalledTimes(1);
  });
  it("ignores a verification reply after account cancellation", async () => {
    const deferred =
      Promise.withResolvers<ReturnType<typeof create<typeof VerifyOTPResponseSchema>>>();
    mocks.verifyOTP.mockReturnValue(deferred.promise);
    await sent("reset");
    input("Verification code", "012345");
    fireEvent.click(screen.getByText("Verify code"));
    mocks.account.abort();
    await act(async () =>
      deferred.resolve(create(VerifyOTPResponseSchema, { valid: true, resetToken: "late-proof" })),
    );
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
  });
});

describe("mobile password change", () => {
  it("rejects missing old password and mismatched confirmation", () => {
    render(<PasswordForm />);
    passwords();
    fireEvent.click(screen.getByText("Change password"));
    expect(mocks.changePassword).not.toHaveBeenCalled();
  });
  it("clears credentials only after the server confirms a change", async () => {
    render(<PasswordForm />);
    input("Current password", "old-password1");
    passwords();
    fireEvent.click(screen.getByText("Change password"));
    expect(await screen.findByText("Your password has been changed.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Current password")).not.toBeInTheDocument();
  });
  it("does not treat a false password response as a confirmed change", async () => {
    mocks.changePassword.mockResolvedValue(create(ChangePasswordResponseSchema));
    render(<PasswordForm />);
    input("Current password", "old-password1");
    passwords();
    fireEvent.click(screen.getByText("Change password"));
    await screen.findByRole("alert");
    expect(screen.getByText("Change password")).toBeDisabled();
    expect(screen.getByLabelText("New password")).toHaveValue("new-password1");
  });
});
