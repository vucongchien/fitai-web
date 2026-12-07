"use server";

import { Code, ConnectError, createClient } from "@connectrpc/connect";
import { cookies } from "next/headers";

import {
  AUTH_BACKEND_ERROR_TEXT,
  classifyAuthError,
  cleanAuthErrorMessage,
  detectIdentifierType,
  normalizePhoneNumber,
} from "@/features/auth/model/auth-validation";
import type { AuthErrorCode } from "@/features/auth/model/auth-validation";
import { AuthService } from "@/shared/api/gen/contracts/generic/auth/v1/service/auth_service_pb";
import { ProfileService } from "@/shared/api/gen/contracts/supporting/profile/v1/service/profile_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { createAuthCookieOptions } from "@/shared/auth/cookies";
import { onboardingStateOf, resolveEntryRoute } from "@/shared/auth/route-decision";
import { getAccessToken, isAdminRole, parseJWTRole } from "@/shared/auth/session";
import { safeInternalRedirect } from "@/shared/auth/solo-invite-redirect";

export type AuthActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string; errorCode?: AuthErrorCode; code?: string };

const ACCESS_TOKEN_MAX_AGE = 60 * 15;
const REFRESH_TOKEN_MAX_AGE = 60 * 60 * 24 * 30;

function failure(errorCode: AuthErrorCode, error: string) {
  return { success: false as const, error, errorCode };
}

function backendFailure(cause: unknown, fallbackCode: AuthErrorCode, fallbackText: string) {
  const classified = classifyAuthError(cause);
  if (!classified) {
    return failure(fallbackCode, fallbackText);
  }
  return "code" in classified
    ? failure(classified.code, AUTH_BACKEND_ERROR_TEXT[classified.code])
    : { success: false as const, error: classified.message };
}

function formatIdentifier(raw: string): string {
  const type = detectIdentifierType(raw);
  return type === "phone" ? normalizePhoneNumber(raw) : raw.trim();
}

async function resolvePostLoginRoute(accessToken: string, userId: string): Promise<string> {
  if (!process.env.FITAI_RPC_URL) {
    return "/home";
  }
  try {
    const client = createClient(ProfileService, createServerTransport(accessToken));
    const profile = await client.getProfile({ userId });
    return resolveEntryRoute({ hasValidSession: true, profile: onboardingStateOf(profile) });
  } catch (error) {
    return resolveEntryRoute({ hasValidSession: true, profile: onboardingStateOf(null, error) });
  }
}

async function persistSessionCookies(accessToken: string, refreshToken: string, userId: string) {
  const cookieStore = await cookies();
  cookieStore.set(
    "fitai_access_token",
    accessToken,
    createAuthCookieOptions({ maxAge: ACCESS_TOKEN_MAX_AGE }),
  );
  cookieStore.set(
    "fitai_refresh_token",
    refreshToken,
    createAuthCookieOptions({ maxAge: REFRESH_TOKEN_MAX_AGE }),
  );
  cookieStore.set(
    "fitai_user_id",
    userId,
    createAuthCookieOptions({ maxAge: REFRESH_TOKEN_MAX_AGE }),
  );
}

export async function sendOtpAction(
  rawIdentifier: string,
  purpose: "login" | "register" | "reset_password",
): Promise<AuthActionResult<{ otpToken: string; expiresInSeconds: number }>> {
  const identifier = formatIdentifier(rawIdentifier);
  if (!identifier) {
    return failure("identifierInvalid", "Please enter a valid email or phone number.");
  }

  if (!process.env.FITAI_RPC_URL) {
    return {
      success: true,
      data: {
        otpToken: `mock_otp_${Date.now()}`,
        expiresInSeconds: 60,
      },
    };
  }

  try {
    const client = createClient(AuthService, createServerTransport());
    const response = await client.sendOTP({ identifier, purpose });
    return {
      success: true,
      data: {
        otpToken: response.otpToken,
        expiresInSeconds: Number(response.expiresInSeconds) || 60,
      },
    };
  } catch (error) {
    return backendFailure(
      error,
      "sendOtpFailed",
      "Failed to send verification code. Please try again.",
    );
  }
}

export async function verifyOtpAction(
  otpToken: string,
  code: string,
): Promise<AuthActionResult<{ valid: boolean; resetToken?: string; registrationProof?: string }>> {
  if (!otpToken || !code || code.length !== 6) {
    return failure("codeLength", "Verification code must be 6 digits.");
  }

  if (!process.env.FITAI_RPC_URL) {
    return { success: true, data: { valid: true, registrationProof: "local-mock-proof" } };
  }

  try {
    const client = createClient(AuthService, createServerTransport());
    const response = await client.verifyOTP({ otpToken, code });
    if (!response.valid) {
      return backendFailure(
        response.message,
        "codeRejected",
        "Invalid or expired verification code.",
      );
    }
    return {
      success: true,
      data: {
        valid: true,
        resetToken: response.resetToken,
        ...(response.registrationProof ? { registrationProof: response.registrationProof } : {}),
      },
    };
  } catch (error) {
    return backendFailure(error, "codeRejected", "Invalid or expired verification code.");
  }
}

export async function loginWithPasswordAction(
  rawIdentifier: string,
  password: string,
  destination?: string,
): Promise<AuthActionResult<{ redirectUrl: string }>> {
  const identifier = formatIdentifier(rawIdentifier);
  if (!identifier || !password) {
    return failure("credentialsRequired", "Please enter your email or phone number and password.");
  }

  if (!process.env.FITAI_RPC_URL) {
    await persistSessionCookies("mock_access_token", "mock_refresh_token", "mock_user_id");
    return { success: true, data: { redirectUrl: safeInternalRedirect(destination) ?? "/home" } };
  }

  try {
    const client = createClient(AuthService, createServerTransport());
    const response = await client.login({ identifier, password });
    await persistSessionCookies(response.accessToken, response.refreshToken, response.userId);
    const redirectUrl =
      safeInternalRedirect(destination) ??
      (await resolvePostLoginRoute(response.accessToken, response.userId));
    return { success: true, data: { redirectUrl } };
  } catch {
    // Security: Mask login errors to generic message to prevent account enumeration
    return failure("invalidCredentials", AUTH_BACKEND_ERROR_TEXT.invalidCredentials);
  }
}

function resolveSafeAdminRedirect(redirectTarget?: string): string {
  if (
    redirectTarget &&
    redirectTarget.startsWith("/admin") &&
    !redirectTarget.startsWith("//") &&
    !redirectTarget.startsWith("/admin/login")
  ) {
    return redirectTarget;
  }
  return "/admin";
}

export async function adminLoginAction(
  rawIdentifier: string,
  password: string,
  redirectTarget?: string,
): Promise<AuthActionResult<{ redirectUrl: string }>> {
  const identifier = rawIdentifier.trim();
  if (!identifier || !password) {
    return failure("adminCredentialsRequired", "Please enter your admin email and password.");
  }

  const redirectUrl = resolveSafeAdminRedirect(redirectTarget);

  if (!process.env.FITAI_RPC_URL) {
    await persistSessionCookies(
      "mock_dev_access_token_admin",
      "mock_refresh_token_admin",
      "mock_admin_id",
    );
    return { success: true, data: { redirectUrl } };
  }

  try {
    const client = createClient(AuthService, createServerTransport());
    const response = await client.login({ identifier, password });

    const role = parseJWTRole(response.accessToken);
    if (!isAdminRole(role)) {
      if (response.refreshToken && response.accessToken) {
        const authClient = createClient(AuthService, createServerTransport(response.accessToken));
        await authClient.logout({ refreshToken: response.refreshToken }).catch(() => {});
      }
      return {
        ...failure("adminForbidden", "This account does not have administrator privileges."),
        code: "FORBIDDEN",
      };
    }

    await persistSessionCookies(response.accessToken, response.refreshToken, response.userId);
    return { success: true, data: { redirectUrl } };
  } catch (error) {
    const connectError = ConnectError.from(error);
    if (
      connectError.code === Code.Unavailable ||
      connectError.code === Code.DeadlineExceeded ||
      connectError.code === Code.Unknown
    ) {
      const causeMsg = error instanceof Error ? error.message : "";
      if (
        connectError.code === Code.Unavailable ||
        connectError.code === Code.DeadlineExceeded ||
        /fetch failed|ECONNREFUSED|ENOTFOUND|network/i.test(causeMsg)
      ) {
        return {
          ...failure(
            "adminServiceUnavailable",
            "Cannot reach authentication server. Please verify the backend service is running.",
          ),
          code: "SERVICE_UNAVAILABLE",
        };
      }
    }

    return {
      ...failure("adminInvalidCredentials", "Invalid email or password. Please try again."),
      code: "UNAUTHENTICATED",
    };
  }
}

export async function registerAction(payload: {
  otpProof: string;
  identifier: string;
  password: string;
  fullName: string;
  destination?: string;
}): Promise<AuthActionResult<{ redirectUrl: string }>> {
  const identifier = formatIdentifier(payload.identifier);
  if (!identifier || !payload.password || !payload.fullName || !payload.otpProof) {
    return failure("requiredFields", "Please fill in all required fields.");
  }

  if (!process.env.FITAI_RPC_URL) {
    await persistSessionCookies("mock_access_token", "mock_refresh_token", "mock_user_id");
    return {
      success: true,
      data: { redirectUrl: safeInternalRedirect(payload.destination) ?? "/onboarding" },
    };
  }

  try {
    const client = createClient(AuthService, createServerTransport());
    await client.registerVerified({
      registration: {
        identifier,
        otpProof: payload.otpProof,
        password: payload.password,
        // Gender and date of birth are asked in onboarding.
        fullName: payload.fullName,
      },
    });

    const loginRes = await client.login({ identifier, password: payload.password });
    await persistSessionCookies(loginRes.accessToken, loginRes.refreshToken, loginRes.userId);

    return {
      success: true,
      data: { redirectUrl: safeInternalRedirect(payload.destination) ?? "/onboarding" },
    };
  } catch (error) {
    return backendFailure(error, "registerFailed", "Registration failed. Please try again.");
  }
}

export async function resetPasswordAction(
  resetToken: string,
  newPassword: string,
  confirmPassword: string,
): Promise<AuthActionResult<{ message: string }>> {
  if (!resetToken) {
    return failure("resetSessionInvalid", "Reset session is invalid. Please start over.");
  }
  if (newPassword.length < 8) {
    return failure("passwordTooShort", "Password must be at least 8 characters.");
  }
  if (newPassword !== confirmPassword) {
    return failure("passwordMismatch", "Passwords do not match.");
  }

  if (!process.env.FITAI_RPC_URL) {
    return { success: true, data: { message: "Password reset successful." } };
  }

  try {
    const client = createClient(AuthService, createServerTransport());
    const response = await client.resetPassword({ resetToken, newPassword, confirmPassword });
    return { success: true, data: { message: response.message || "Password reset successful." } };
  } catch (error) {
    return backendFailure(error, "resetFailed", "Failed to reset password. Please try again.");
  }
}

export async function changePasswordAction(
  oldPassword: string,
  newPassword: string,
  confirmPassword: string,
): Promise<AuthActionResult<{ message: string }>> {
  if (!oldPassword) {
    return { success: false, error: "Current password is required." };
  }
  if (newPassword.length < 8) {
    return { success: false, error: "Password must be at least 8 characters." };
  }
  if (newPassword !== confirmPassword) {
    return { success: false, error: "Passwords do not match." };
  }
  if (oldPassword === newPassword) {
    return { success: false, error: "New password must be different from current password." };
  }

  const accessToken = await getAccessToken();
  if (!accessToken) {
    return { success: false, error: "Your session has expired. Please log in again." };
  }

  if (!process.env.FITAI_RPC_URL) {
    return { success: true, data: { message: "Password updated successfully." } };
  }

  try {
    const client = createClient(AuthService, createServerTransport(accessToken));
    const response = await client.changePassword({ oldPassword, newPassword, confirmPassword });
    if (!response.success) {
      return { success: false, error: response.message || "Failed to change password." };
    }
    if (response.accessToken && response.refreshToken) {
      const cookieStore = await cookies();
      cookieStore.set(
        "fitai_access_token",
        response.accessToken,
        createAuthCookieOptions({ maxAge: ACCESS_TOKEN_MAX_AGE }),
      );
      cookieStore.set(
        "fitai_refresh_token",
        response.refreshToken,
        createAuthCookieOptions({ maxAge: REFRESH_TOKEN_MAX_AGE }),
      );
    }
    return {
      success: true,
      data: { message: response.message || "Password updated successfully." },
    };
  } catch (error) {
    return {
      success: false,
      error: cleanAuthErrorMessage(error, "Failed to change password. Please try again."),
    };
  }
}
