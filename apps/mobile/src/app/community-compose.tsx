import { Code, ConnectError } from "@connectrpc/connect";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";

import { useAccountWrite } from "../api/use-account-write";
import { useAuth, useClients } from "../auth/provider";
import { postInput } from "../social/model";
import { Choice, Choices } from "../ui/choice";
import { Action, Body, ErrorMessage, Field, Screen } from "../ui/primitives";

export default function ComposeScreen() {
  const clients = useClients();
  const { sessionKey, userId } = useAuth();
  const cache = useQueryClient();
  const write = useAccountWrite();
  const [caption, setCaption] = useState("");
  const [visibility, setVisibility] = useState("PUBLIC");
  const [media, setMedia] = useState("");
  const [showMedia, setShowMedia] = useState(false);
  const [error, setError] = useState("");
  function publish() {
    try {
      const request = postInput(caption, visibility, media);
      setError("");
      void write.run(
        async (signal) => {
          const response = await clients.social.createPost(request, { signal });
          if (!response.item?.id || response.item.userId !== userId)
            throw new ConnectError("Post acknowledgment could not be confirmed.", Code.Unknown);
          return response.item;
        },
        (item) => {
          void cache.invalidateQueries({ queryKey: [sessionKey, "social"] });
          router.replace({ pathname: "/post/[postId]", params: { postId: item.id } });
        },
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check your post.");
    }
  }
  return (
    <Screen>
      <Field
        label="What's on your mind?"
        multiline
        value={caption}
        onChangeText={setCaption}
        editable={!write.locked}
      />
      <Action
        title={showMedia ? "Hide image links" : media ? "Edit image links" : "Add image links"}
        variant="secondary"
        disabled={write.locked}
        onPress={() => setShowMedia(!showMedia)}
      />
      {showMedia ? (
        <Field
          label="Image links (HTTPS, one per line)"
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          value={media}
          onChangeText={setMedia}
          editable={!write.locked}
        />
      ) : null}
      <Choices title="Who can see this post?">
        {[
          { value: "PUBLIC", label: "Everyone" },
          { value: "FOLLOWERS_ONLY", label: "Followers" },
          { value: "PRIVATE", label: "Only me" },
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
      {error || write.error ? <ErrorMessage>{error || write.error}</ErrorMessage> : null}
      <Action
        title={write.pending ? "Publishing…" : "Publish post"}
        disabled={write.locked}
        onPress={publish}
      />
      {write.uncertain ? (
        <>
          <Body>
            Check your profile feed before publishing another copy. This request will not be sent
            again automatically.
          </Body>
          <Action
            title="Review your posts"
            variant="secondary"
            onPress={() =>
              router.push({ pathname: "/person/[userId]", params: { userId: userId ?? "" } })
            }
          />
        </>
      ) : null}
    </Screen>
  );
}
