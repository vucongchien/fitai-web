"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import { detectIdentifierType, feedbackOf } from "@/features/auth/model/auth-validation";
import type { AuthErrorCode, AuthFeedback } from "@/features/auth/model/auth-validation";
import { useAuthFeedbackText } from "@/features/auth/model/use-auth-feedback";
import { loginWithPasswordAction } from "@/features/auth/server/auth-actions";
import { openOAuthPopup } from "@/features/auth/ui/login-actions";

export function useLoginFlow(defaultIdentifier = "", destination?: string) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState(defaultIdentifier);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const feedbackText = useAuthFeedbackText();
  const [feedback, setFeedback] = useState<AuthFeedback | null>(null);
  const [invalidFields, setInvalidFields] = useState<{
    identifier?: AuthErrorCode;
    password?: AuthErrorCode;
  }>({});
  const [isPending, setIsPending] = useState(false);

  const identifierType = detectIdentifierType(identifier);
  const isIdentifierValid = identifierType !== "invalid";

  const handlePasswordSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const idInput = form?.elements?.namedItem("identifier") as HTMLInputElement | null;
    const pwdInput = form?.elements?.namedItem("password") as HTMLInputElement | null;

    const effectiveIdentifier = (idInput?.value || identifier).trim();
    const effectivePassword = pwdInput?.value || password;

    const identifierError: AuthErrorCode | undefined = !effectiveIdentifier
      ? "identifierMissing"
      : detectIdentifierType(effectiveIdentifier) === "invalid"
        ? "identifierFormat"
        : undefined;
    const passwordError: AuthErrorCode | undefined = effectivePassword
      ? undefined
      : "passwordMissing";
    setInvalidFields({ identifier: identifierError, password: passwordError });
    setFeedback(null);
    if (identifierError || passwordError) {
      (identifierError ? idInput : pwdInput)?.focus();
      return;
    }
    setIsPending(true);
    try {
      const result = await loginWithPasswordAction(
        effectiveIdentifier,
        effectivePassword,
        destination,
      );
      if (result.success) {
        router.push(destination ?? result.data.redirectUrl);
      } else {
        setFeedback(feedbackOf(result));
      }
    } finally {
      setIsPending(false);
    }
  };

  const triggerOAuth = useCallback(
    (provider: "google" | "facebook") => {
      setIsPending(true);
      setFeedback(null);
      setInvalidFields({});
      const popup = openOAuthPopup(provider, destination);
      if (!popup) {
        setIsPending(false);
        return;
      }

      let cleanedUp = false;
      const cleanup = () => {
        if (cleanedUp) return;
        cleanedUp = true;
        clearInterval(pollClosed);
        setIsPending(false);
      };

      const onMessage = (event: MessageEvent) => {
        if (event.origin !== window.location.origin || event.source !== popup) return;
        if (event.data?.type === "OAUTH_COMPLETE") {
          window.removeEventListener("message", onMessage);
          try {
            popup.close();
          } catch {}
          cleanup();
          const dest =
            typeof event.data.dest === "string" && event.data.dest.startsWith("/")
              ? event.data.dest
              : "/home";
          window.location.assign(destination ?? dest);
          return;
        }

        if (event.data?.type === "OAUTH_ERROR") {
          window.removeEventListener("message", onMessage);
          try {
            popup.close();
          } catch {}
          cleanup();
          setFeedback(
            event.data.message ? { message: event.data.message } : { code: "oauthFailed" },
          );
        }
      };

      window.addEventListener("message", onMessage);

      const pollClosed = window.setInterval(() => {
        if (popup.closed) {
          window.removeEventListener("message", onMessage);
          cleanup();
        }
      }, 300);
    },
    [destination],
  );

  const handleGoogleLogin = useCallback(() => {
    triggerOAuth("google");
  }, [triggerOAuth]);

  const handleFacebookLogin = useCallback(() => {
    triggerOAuth("facebook");
  }, [triggerOAuth]);

  return {
    identifier,
    setIdentifier,
    password,
    setPassword,
    showPassword,
    setShowPassword,
    errorMessage: feedbackText(feedback),
    clearError: () => setFeedback(null),
    isPending,
    isIdentifierValid,
    invalidFields: {
      identifier: feedbackText(invalidFields.identifier && { code: invalidFields.identifier }),
      password: feedbackText(invalidFields.password && { code: invalidFields.password }),
    },
    clearInvalidField: (field: "identifier" | "password") =>
      setInvalidFields((current) => ({ ...current, [field]: undefined })),
    handlePasswordSubmit,
    handleGoogleLogin,
    handleFacebookLogin,
  };
}
