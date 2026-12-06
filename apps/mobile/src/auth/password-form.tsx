import { Code, ConnectError } from "@connectrpc/connect";
import { useState } from "react";

import { useAccountWrite } from "../api/use-account-write";
import { Action, Body, ErrorMessage, Field } from "../ui/primitives";
import { confirmedPassword } from "./credential-model";
import { useAuth, useClients } from "./provider";

export function PasswordForm() {
  const { adoptTokens } = useAuth();
  const clients = useClients();
  const write = useAccountWrite();
  const [oldPassword, setOldPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  function save() {
    try {
      const newPassword = confirmedPassword(password, confirmation);
      if (!oldPassword) throw new Error("Enter your current password.");
      setError("");
      void write.run(
        async (signal) => {
          const response = await clients.auth.changePassword(
            { oldPassword, newPassword, confirmPassword: confirmation },
            { signal },
          );
          if (!response.success)
            throw new ConnectError("Password change could not be confirmed.", Code.Unknown);
          if (response.accessToken && response.refreshToken) {
            await adoptTokens({
              accessToken: response.accessToken,
              refreshToken: response.refreshToken,
            });
          }
        },
        () => {
          setOldPassword("");
          setPassword("");
          setConfirmation("");
          setSaved(true);
        },
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check your passwords.");
    }
  }
  if (saved) return <Body>Your password has been changed.</Body>;
  return (
    <>
      <Field
        label="Current password"
        value={oldPassword}
        onChangeText={setOldPassword}
        editable={!write.locked}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="current-password"
      />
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
      {error || write.error ? <ErrorMessage>{error || write.error}</ErrorMessage> : null}
      {write.uncertain ? (
        <Body>
          Your password may already have changed. Sign out from Profile and try logging in with the
          new password before making another change.
        </Body>
      ) : null}
      <Action
        title={write.pending ? "Updating…" : "Change password"}
        disabled={write.locked}
        onPress={save}
      />
    </>
  );
}
