"use client";

import { useCallback, useState } from "react";

import {
  detectIdentifierType,
  feedbackOf,
  getEmailProviderUrl,
  maskIdentifier,
} from "@/features/auth/model/auth-validation";
import type { AuthFeedback } from "@/features/auth/model/auth-validation";
import { useAuthFeedbackText } from "@/features/auth/model/use-auth-feedback";
import {
  resetPasswordAction,
  sendOtpAction,
  verifyOtpAction,
} from "@/features/auth/server/auth-actions";

export type ForgotPasswordStep = "IDENTIFIER" | "VERIFY_OTP" | "NEW_PASSWORD" | "SUCCESS";

export function useForgotPasswordFlow() {
  const [step, setStep] = useState<ForgotPasswordStep>("IDENTIFIER");
  const [identifier, setIdentifier] = useState("");
  const [otpToken, setOtpToken] = useState("");
  const [resetToken, setResetToken] = useState("");
  const feedbackText = useAuthFeedbackText();
  const [feedback, setFeedback] = useState<AuthFeedback | null>(null);
  const [isPending, setIsPending] = useState(false);

  const identifierType = detectIdentifierType(identifier);
  const isIdentifierValid = identifierType !== "invalid";
  const maskedIdentifier = isIdentifierValid ? maskIdentifier(identifier) : "";
  const emailProviderUrl = identifierType === "email" ? getEmailProviderUrl(identifier) : null;

  const handleSendOtp = useCallback(async () => {
    if (!isIdentifierValid) {
      setFeedback({ code: "identifierInvalid" });
      return;
    }
    setFeedback(null);
    setIsPending(true);
    try {
      const result = await sendOtpAction(identifier, "reset_password");
      if (result.success) {
        setOtpToken(result.data.otpToken);
      }
      // Anti-enumeration: always advance to OTP step regardless of result.
      // If identifier doesn't exist, backend may return error but we swallow it.
      setStep("VERIFY_OTP");
    } catch {
      setFeedback({ code: "somethingWentWrong" });
    } finally {
      setIsPending(false);
    }
  }, [identifier, isIdentifierValid]);

  const handleVerifyOtp = useCallback(
    async (code: string) => {
      setFeedback(null);
      setIsPending(true);
      try {
        const result = await verifyOtpAction(otpToken, code);
        if (result.success && result.data.resetToken) {
          setResetToken(result.data.resetToken);
          setStep("NEW_PASSWORD");
          return;
        }
        setFeedback(result.success ? { code: "verificationFailed" } : feedbackOf(result));
      } finally {
        setIsPending(false);
      }
    },
    [otpToken],
  );

  const handleResetPassword = useCallback(
    async (newPassword: string, confirmPassword: string) => {
      if (newPassword.length < 8) {
        setFeedback({ code: "passwordTooShort" });
        return;
      }
      if (newPassword !== confirmPassword) {
        setFeedback({ code: "passwordMismatch" });
        return;
      }
      setFeedback(null);
      setIsPending(true);
      try {
        const result = await resetPasswordAction(resetToken, newPassword, confirmPassword);
        if (result.success) {
          setStep("SUCCESS");
          return;
        }
        // If resetToken expired, guide user to start over
        if (
          result.error.toLowerCase().includes("expired") ||
          result.error.toLowerCase().includes("invalid")
        ) {
          setFeedback({ code: "resetSessionExpired" });
          return;
        }
        setFeedback(feedbackOf(result));
      } finally {
        setIsPending(false);
      }
    },
    [resetToken],
  );

  const handleResendOtp = useCallback(async () => {
    setFeedback(null);
    setIsPending(true);
    try {
      const result = await sendOtpAction(identifier, "reset_password");
      if (result.success) {
        setOtpToken(result.data.otpToken);
      }
    } catch {
      setFeedback({ code: "somethingWentWrong" });
    } finally {
      setIsPending(false);
    }
  }, [identifier]);

  const goToIdentifierStep = useCallback(() => {
    setStep("IDENTIFIER");
    setFeedback(null);
    setOtpToken("");
    setResetToken("");
  }, []);

  const reset = useCallback(() => {
    setStep("IDENTIFIER");
    setIdentifier("");
    setOtpToken("");
    setResetToken("");
    setFeedback(null);
    setIsPending(false);
  }, []);

  return {
    step,
    identifier,
    setIdentifier,
    identifierType,
    isIdentifierValid,
    maskedIdentifier,
    emailProviderUrl,
    otpToken,
    errorMessage: feedbackText(feedback),
    isSessionExpired:
      feedback !== null && "code" in feedback && feedback.code === "resetSessionExpired",
    clearError: () => setFeedback(null),
    isPending,
    handleSendOtp,
    handleVerifyOtp,
    handleResetPassword,
    handleResendOtp,
    goToIdentifierStep,
    reset,
  };
}
