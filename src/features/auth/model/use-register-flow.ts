"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  detectIdentifierType,
  feedbackOf,
  getEmailProviderUrl,
} from "@/features/auth/model/auth-validation";
import type { AuthFeedback } from "@/features/auth/model/auth-validation";
import { useAuthFeedbackText } from "@/features/auth/model/use-auth-feedback";
export type RegisterSubStep = "VERIFY_IDENTIFIER" | "PROFILE_DETAILS";
import {
  registerAction,
  sendOtpAction,
  verifyOtpAction,
} from "@/features/auth/server/auth-actions";
import {
  createProfileImageUploadServerAction,
  updateIdentityServerAction,
} from "@/features/profile/server/profile-actions";
import { uploadImage } from "@/shared/lib/upload-image";

export function useRegisterFlow(destination?: string) {
  const router = useRouter();
  const [subStep, setSubStep] = useState<RegisterSubStep>("VERIFY_IDENTIFIER");
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [otpToken, setOtpToken] = useState("");
  const [registrationProof, setRegistrationProof] = useState("");
  const feedbackText = useAuthFeedbackText();
  const [feedback, setFeedback] = useState<AuthFeedback | null>(null);
  const [isPending, setIsPending] = useState(false);

  const identifierType = detectIdentifierType(identifier);
  const isIdentifierValid = identifierType !== "invalid";
  const mailUrl = getEmailProviderUrl(identifier);

  const handleSendOtp = async (): Promise<boolean> => {
    if (!isIdentifierValid) {
      setFeedback({ code: "registerIdentifierInvalid" });
      return false;
    }
    setFeedback(null);
    setIsPending(true);
    try {
      const result = await sendOtpAction(identifier, "register");
      if (result.success) {
        setOtpToken(result.data.otpToken);
        setIsOtpSent(true);
        return true;
      }
      setFeedback(feedbackOf(result));
      return false;
    } finally {
      setIsPending(false);
    }
  };

  const handleVerifyOtp = async (code: string) => {
    setFeedback(null);
    setIsPending(true);
    try {
      const result = await verifyOtpAction(otpToken, code);
      if (result.success && result.data.registrationProof) {
        setRegistrationProof(result.data.registrationProof);
        setSubStep("PROFILE_DETAILS");
      } else {
        setFeedback(result.success ? { code: "registerCodeRequired" } : feedbackOf(result));
      }
    } finally {
      setIsPending(false);
    }
  };

  const handleProfileSubmit = async (
    e: React.FormEvent,
    data: {
      fullName: string;
      password: string;
      avatarFile: File | null;
    },
  ) => {
    e.preventDefault();
    if (!data.fullName.trim() || !data.password) {
      setFeedback({ code: "nameAndPasswordRequired" });
      return;
    }
    if (data.password.length < 8) {
      setFeedback({ code: "passwordTooShort" });
      return;
    }
    setFeedback(null);
    setIsPending(true);
    try {
      const result = await registerAction({
        identifier,
        otpProof: registrationProof,
        password: data.password,
        fullName: data.fullName.trim(),
        destination,
      });

      if (result.success) {
        // Upload either the user-picked photo or the rasterized default Multiavatar now that the session exists.
        const avatarToUpload =
          data.avatarFile ??
          (await import("@/features/auth/model/use-multiavatar").then((mod) =>
            mod.multiavatarToPngFile(data.fullName.trim()),
          ));

        if (avatarToUpload) {
          const uploaded = await uploadImage(avatarToUpload, createProfileImageUploadServerAction);
          if (uploaded.ok) {
            const updated = await updateIdentityServerAction({ avatarUrl: uploaded.url });
            if (!updated.success) {
              console.warn(
                "[useRegisterFlow] Failed to save registration avatar:",
                updated.message,
              );
            }
          } else {
            console.warn("[useRegisterFlow] Failed to upload registration avatar:", uploaded.error);
          }
        } else {
          console.warn("[useRegisterFlow] Could not rasterize default Multiavatar PNG.");
        }
        router.push(destination ?? result.data.redirectUrl);
      } else {
        setFeedback(feedbackOf(result));
      }
    } finally {
      setIsPending(false);
    }
  };

  const resetToIdentifier = () => {
    setIsOtpSent(false);
    setRegistrationProof("");
    setFeedback(null);
  };

  return {
    subStep,
    isOtpSent,
    identifier,
    setIdentifier,
    errorMessage: feedbackText(feedback),
    clearError: () => setFeedback(null),
    isPending,
    identifierType,
    isIdentifierValid,
    mailUrl,
    handleSendOtp,
    handleVerifyOtp,
    handleProfileSubmit,
    resetToIdentifier,
  };
}
