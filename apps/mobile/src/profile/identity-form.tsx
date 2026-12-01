import { Code, ConnectError } from "@connectrpc/connect";
import type { GetProfileResponse } from "@fitai/contracts/contracts/supporting/profile/v1/message/profile_messages_pb";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useAccountWrite } from "../api/use-account-write";
import { useAuth, useClients } from "../auth/provider";
import { Action, Body, ErrorMessage, Field } from "../ui/primitives";

export function IdentityForm({ profile }: { profile: GetProfileResponse }) {
  const clients = useClients();
  const { sessionKey, userId } = useAuth();
  const cache = useQueryClient();
  const write = useAccountWrite();
  const [name, setName] = useState(profile.fullName);
  const [saved, setSaved] = useState("");
  function save() {
    void write.run(
      async (signal) => {
        const response = await clients.profile.updateIdentity(
          { fullName: name.trim() },
          { signal },
        );
        if (response.userId !== userId)
          throw new ConnectError("The server did not confirm this profile update.", Code.Unknown);
        return response;
      },
      (response) => {
        setName(response.fullName);
        setSaved(response.fullName);
        void cache.invalidateQueries({ queryKey: [sessionKey, "profile"] });
      },
    );
  }
  return (
    <>
      <Field
        label="Full name"
        value={name}
        onChangeText={setName}
        editable={!write.locked}
        maxLength={100}
        autoComplete="name"
      />
      {saved ? <Body>Saved as {saved}.</Body> : null}
      {write.error ? <ErrorMessage>{write.error}</ErrorMessage> : null}
      <Action
        title={write.pending ? "Saving profile…" : "Save name"}
        disabled={write.locked || !name.trim()}
        onPress={save}
      />
    </>
  );
}
