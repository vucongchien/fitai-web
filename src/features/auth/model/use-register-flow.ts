"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { detectIdentifierType, getEmailProviderUrl } from "@/features/auth/model/auth-validation";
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
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  const identifierType = detectIdentifierType(identifier);
  const isIdentifierValid = identifierType !== "invalid";
  const mailUrl = getEmailProviderUrl(identifier);

  const handleSendOtp = async (): Promise<boolean> => {
    if (!isIdentifierValid) {
      setErrorMessage("Please enter a valid email or phone number to register.");
      return false;
    }
    setErrorMessage(null);
    setIsPending(true);
    try {
      const result = await sendOtpAction(identifier, "register");
      if (result.success) {
        setOtpToken(result.data.otpToken);
        setIsOtpSent(true);
        return true;
      }
      setErrorMessage(result.error);
      return false;
    } finally {
      setIsPending(false);
    }
  };

  const handleVerifyOtp = async (code: string) => {
    setErrorMessage(null);
    setIsPending(true);
    try {
      const result = await verifyOtpAction(otpToken, code);
      if (result.success && result.data.registrationProof) {
        setRegistrationProof(result.data.registrationProof);
        setSubStep("PROFILE_DETAILS");
      } else {
        setErrorMessage(
          result.success ? "Request a new code to verify registration." : result.error,
        );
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
      setErrorMessage("Please fill in your full name and password.");
      return;
    }
    if (data.password.length < 8) {
      setErrorMessage("Password must be at least 8 characters.");
      return;
    }
    setErrorMessage(null);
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
        // The account exists and the session is set, so the photo can go to storage now.
        // A failed upload leaves the generated avatar; it can be changed later in Profile.
        if (data.avatarFile) {
          const uploaded = await uploadImage(data.avatarFile, createProfileImageUploadServerAction);
          if (uploaded.ok) {
            await updateIdentityServerAction({ avatarUrl: uploaded.url });
          }
        }
        router.push(destination ?? result.data.redirectUrl);
      } else {
        setErrorMessage(result.error);
      }
    } finally {
      setIsPending(false);
    }
  };

  const resetToIdentifier = () => {
    setIsOtpSent(false);
    setRegistrationProof("");
    setErrorMessage(null);
  };

  return {
    subStep,
    isOtpSent,
    identifier,
    setIdentifier,
    errorMessage,
    setErrorMessage,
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
