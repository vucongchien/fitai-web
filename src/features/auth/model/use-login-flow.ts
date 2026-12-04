"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import { detectIdentifierType } from "@/features/auth/model/auth-validation";
import { loginWithPasswordAction } from "@/features/auth/server/auth-actions";
import { openOAuthPopup } from "@/features/auth/ui/login-actions";

export function useLoginFlow(defaultIdentifier = "", destination?: string) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState(defaultIdentifier);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [invalidFields, setInvalidFields] = useState<{ identifier?: string; password?: string }>(
    {},
  );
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

    const identifierError = !effectiveIdentifier
      ? "Enter your email or phone number."
      : detectIdentifierType(effectiveIdentifier) === "invalid"
        ? "Enter a valid email or 10-digit phone number."
        : undefined;
    const passwordError = effectivePassword ? undefined : "Enter your password.";
    setInvalidFields({ identifier: identifierError, password: passwordError });
    setErrorMessage(null);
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
        setErrorMessage(result.error);
      }
    } finally {
      setIsPending(false);
    }
  };

  const triggerOAuth = useCallback(
    (provider: "google" | "facebook") => {
      setIsPending(true);
      setErrorMessage(null);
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
          setErrorMessage(event.data.message || "OAuth login failed");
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
    errorMessage,
    setErrorMessage,
    isPending,
    isIdentifierValid,
    invalidFields,
    clearInvalidField: (field: "identifier" | "password") =>
      setInvalidFields((current) => ({ ...current, [field]: undefined })),
    handlePasswordSubmit,
    handleGoogleLogin,
    handleFacebookLogin,
  };
}
