import { Code, ConnectError } from "@connectrpc/connect";
import type { GetProfileResponse } from "@fitai/contracts/contracts/supporting/profile/v1/message/profile_messages_pb";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { mobileKeys } from "../api/query-keys";
import { useAccountWrite } from "../api/use-account-write";
import { useAuth, useClients } from "../auth/provider";
import { Action, Body, ErrorMessage, Field } from "../ui/primitives";
import { ImageUpload } from "./image-upload";

export function IdentityForm({ profile }: { profile: GetProfileResponse }) {
  const clients = useClients();
  const { sessionKey, userId } = useAuth();
  const cache = useQueryClient();
  const write = useAccountWrite();
  const [name, setName] = useState(profile.fullName);
  const [avatar, setAvatar] = useState(profile.avatarUrl);
  const [saved, setSaved] = useState("");
  function save() {
    void write.run(
      async (signal) => {
        const response = await clients.profile.updateIdentity(
          { fullName: name.trim(), avatarUrl: avatar !== profile.avatarUrl ? avatar : undefined },
          { signal },
        );
        if (response.userId !== userId)
          throw new ConnectError("The server did not confirm this profile update.", Code.Unknown);
        return response;
      },
      (response) => {
        setName(response.fullName);
        setSaved(response.fullName);
        void cache.invalidateQueries({ queryKey: mobileKeys.profile(sessionKey) });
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
      <ImageUpload
        label="Choose profile photo"
        value={avatar}
        onChange={setAvatar}
        disabled={write.locked}
      />
      {saved ? <Body>Saved as {saved}.</Body> : null}
      {write.error ? <ErrorMessage>{write.error}</ErrorMessage> : null}
      <Action
        title={write.pending ? "Saving profile…" : "Save profile"}
        disabled={write.locked || !name.trim()}
        onPress={save}
      />
    </>
  );
}
