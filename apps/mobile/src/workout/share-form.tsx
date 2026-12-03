import { Code, ConnectError } from "@connectrpc/connect";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";

import { useAccountWrite } from "../api/use-account-write";
import { useAuth, useClients } from "../auth/provider";
import { Choice, Choices } from "../ui/choice";
import { Action, Body, ErrorMessage, Field } from "../ui/primitives";

export function ShareWorkout({ sessionId }: { sessionId: string }) {
  const clients = useClients();
  const { userId, sessionKey } = useAuth();
  const cache = useQueryClient();
  const write = useAccountWrite();
  const [caption, setCaption] = useState("");
  const [visibility, setVisibility] = useState("PUBLIC");
  const [shared, setShared] = useState(false);
  if (shared)
    return (
      <>
        <Body>Your workout has been shared.</Body>
        <Action
          title="View your posts"
          variant="secondary"
          onPress={() =>
            router.push({ pathname: "/person/[userId]", params: { userId: userId ?? "" } })
          }
        />
      </>
    );
  return (
    <>
      <Field
        label="Share your training update"
        multiline
        value={caption}
        editable={!write.locked}
        onChangeText={setCaption}
      />
      <Choices title="Workout audience">
        {[
          { value: "PUBLIC", label: "Everyone" },
          { value: "FOLLOWERS_ONLY", label: "Followers" },
        ].map((option) => (
          <Choice
            key={option.value}
            label={option.label}
            role="radio"
            selected={visibility === option.value}
            onPress={() => {
              if (!write.locked) setVisibility(option.value);
            }}
          />
        ))}
      </Choices>
      <Action
        title={write.pending ? "Sharing…" : "Share workout"}
        disabled={write.locked}
        onPress={() => {
          void write.run(
            async (signal) => {
              const result = await clients.workouts.shareWorkoutSession(
                { sessionId, caption: caption.trim(), visibility },
                { signal },
              );
              if (!result.isShared || result.sessionId !== sessionId)
                throw new ConnectError("Workout sharing could not be confirmed.", Code.Unknown);
            },
            () => {
              setShared(true);
              setCaption("");
              void cache.invalidateQueries({ queryKey: [sessionKey, "social"] });
            },
          );
        }}
      />
      {write.error ? <ErrorMessage>{write.error}</ErrorMessage> : null}
    </>
  );
}
