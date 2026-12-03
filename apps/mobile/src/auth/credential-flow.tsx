import { Code, ConnectError } from "@connectrpc/connect";
import { router } from "expo-router";
import { useState } from "react";

import { useAccountWrite } from "../api/use-account-write";
import { Action, Body, ErrorMessage, Field, Screen } from "../ui/primitives";
import {
  accountIdentifier,
  confirmedPassword,
  otpCode,
  otpSession,
  registration,
} from "./credential-model";
import { useClients } from "./provider";
import { useCountdown } from "./use-countdown";

type Mode = "register" | "reset";

export function CredentialFlow({ mode, onRestart }: { mode: Mode; onRestart(): void }) {
  const clients = useClients();
  const write = useAccountWrite();
  const [step, setStep] = useState<"identifier" | "code" | "password" | "complete">("identifier");
  const [identifier, setIdentifier] = useState("");
  const [verification, setVerification] = useState<ReturnType<typeof otpSession>>();
  const [code, setCode] = useState("");
  const [proof, setProof] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [resendAt, setResendAt] = useState(0);
  const [error, setError] = useState("");
  const resendSeconds = useCountdown(resendAt);
  const expirySeconds = useCountdown(verification?.expiresAt ?? 0);

  function sendCode() {
    try {
      const target = verification?.identifier ?? accountIdentifier(identifier);
      if (Date.now() < resendAt) throw new Error("Wait before requesting another code.");
      setError("");
      setResendAt(Date.now() + 60_000);
      void write.run(
        async (signal) =>
          otpSession(
            await clients.auth.sendOTP(
              { identifier: target, purpose: mode === "register" ? "register" : "reset_password" },
              { signal },
            ),
            target,
          ),
        (result) => {
          setVerification(result);
          setCode("");
          setStep("code");
        },
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check your account details.");
    }
  }

  function verify() {
    if (!verification) return;
    try {
      const value = otpCode(code, verification.expiresAt);
      setError("");
      void write.run(
        async (signal) => {
          const response = await clients.auth.verifyOTP(
            { otpToken: verification.token, code: value },
            { signal },
          );
          if (
            !response.valid ||
            !(mode === "reset" ? response.resetToken : response.registrationProof)
          )
            throw new ConnectError(
              "Verification could not be confirmed. Request a new code before trying again.",
              Code.Unknown,
            );
          return response;
        },
        (response) => {
          setProof(mode === "reset" ? response.resetToken : response.registrationProof);
          setCode("");
          setStep("password");
        },
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check your code.");
    }
  }

  function save() {
    try {
      if (!verification) throw new Error("Verify your email or phone first.");
      const newPassword = confirmedPassword(password, confirmation);
      const request =
        mode === "register"
          ? registration({ identifier: verification.identifier, fullName, password, confirmation })
          : undefined;
      if (!proof) throw new Error("Start again to verify your account.");
      setError("");
      void write.run(
        async (signal) => {
          if (request) {
            const response = await clients.auth.registerVerified(
              { registration: { ...request, otpProof: proof } },
              { signal },
            );
            if (!response.message.trim())
              throw new ConnectError("Account creation could not be confirmed.", Code.Unknown);
          } else {
            const response = await clients.auth.resetPassword(
              { resetToken: proof, newPassword, confirmPassword: confirmation },
              { signal },
            );
            if (!response.success)
              throw new ConnectError("Password reset could not be confirmed.", Code.Unknown);
          }
        },
        () => {
          setPassword("");
          setConfirmation("");
          setProof("");
          setVerification(undefined);
          setStep("complete");
        },
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check your details.");
    }
  }

  if (step === "complete")
    return (
      <Screen title={mode === "register" ? "Account created" : "Password updated"}>
        <Body>
          {mode === "register"
            ? "Your account is ready. Log in to set up your training profile."
            : "Your password has been changed. Log in with your new password."}
        </Body>
        <Action title="Back to log in" onPress={() => router.replace("/sign-in")} />
      </Screen>
    );
  return (
    <Screen title={mode === "register" ? "Create an account" : "Reset password"}>
      {step === "identifier" ? (
        <>
          <Body>
            {mode === "register"
              ? "Use your email or Vietnamese phone number to get started."
              : "Request a verification code for the email or phone number on your account."}
          </Body>
          <Field
            label="Email or phone"
            value={identifier}
            onChangeText={setIdentifier}
            editable={!write.locked}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
          />
          <Action
            title={write.pending ? "Requesting code…" : "Send verification code"}
            disabled={write.locked || !identifier.trim() || resendSeconds > 0}
            onPress={sendCode}
          />
        </>
      ) : null}
      {step === "code" && verification ? (
        <>
          <Body>A code was requested for {verification.identifier}. Check your messages.</Body>
          <Field
            label="Verification code"
            value={code}
            onChangeText={setCode}
            editable={!write.locked}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
          />
          <Body>
            {expirySeconds > 0
              ? `Code expires in ${expirySeconds} seconds.`
              : "Code expired. Request a new one."}
          </Body>
          <Action
            title={write.pending ? "Verifying…" : "Verify code"}
            disabled={write.locked || expirySeconds === 0 || code.length !== 6}
            onPress={verify}
          />
          <Action
            title={resendSeconds > 0 ? `Request another code in ${resendSeconds}s` : "Resend code"}
            variant="secondary"
            disabled={write.locked || resendSeconds > 0}
            onPress={sendCode}
          />
        </>
      ) : null}
      {step === "password" ? (
        <>
          {mode === "register" ? (
            <Field
              label="Full name"
              value={fullName}
              onChangeText={setFullName}
              editable={!write.locked}
              autoComplete="name"
            />
          ) : null}
          <Field
            label="New password"
            value={password}
            onChangeText={setPassword}
            editable={!write.locked}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
          />
          <Field
            label="Confirm password"
            value={confirmation}
            onChangeText={setConfirmation}
            editable={!write.locked}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
          />
          <Body>Use at least 8 characters.</Body>
          <Action
            title={
              write.pending ? "Saving…" : mode === "register" ? "Create account" : "Update password"
            }
            disabled={write.locked}
            onPress={save}
          />
        </>
      ) : null}
      {error || write.error ? <ErrorMessage>{error || write.error}</ErrorMessage> : null}
      {write.uncertain ? (
        <Body>
          {step === "password"
            ? "Try logging in before submitting this change again. It may already have been saved."
            : "A code may have been issued or consumed. Wait before starting a new verification request."}
        </Body>
      ) : null}
      {step !== "password" ? (
        <Action
          title="Start again"
          variant="secondary"
          disabled={write.pending || resendSeconds > 0}
          onPress={onRestart}
        />
      ) : null}
      <Action
        title="Back to log in"
        variant="secondary"
        disabled={write.pending}
        onPress={() => router.replace("/sign-in")}
      />
    </Screen>
  );
}
