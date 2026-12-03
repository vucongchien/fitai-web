import type { ExerciseInfo } from "@fitai/contracts/contracts/supporting/exercise/v1/message/exercise_messages_pb";
import { Image } from "expo-image";
import { openURL } from "expo-linking";
import { useState } from "react";
import { View } from "react-native";

import { Action, Body, ErrorMessage } from "../ui/primitives";

function secureUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}
export function ExerciseMedia({ exercise }: { exercise: ExerciseInfo }) {
  const [failed, setFailed] = useState<string[]>([]);
  const [error, setError] = useState("");
  const video = secureUrl(exercise.videoUrl);
  return (
    <>
      {exercise.images.map((value, index) => {
        const url = secureUrl(value);
        return (
          <View key={`${index}:${value}`}>
            {url && !failed.includes(url) ? (
              <Image
                source={url}
                accessible
                accessibilityLabel={`${exercise.name}, instruction image ${index + 1}`}
                contentFit="contain"
                cachePolicy="none"
                style={{ width: "100%", height: 220 }}
                onError={() => setFailed((current) => [...current, url])}
              />
            ) : (
              <Body>Instruction image unavailable.</Body>
            )}
          </View>
        );
      })}
      {video ? (
        <Action
          title="Watch exercise video"
          variant="secondary"
          onPress={() => {
            void openURL(video).catch(() => setError("Could not open the exercise video."));
          }}
        />
      ) : null}
      {error ? <ErrorMessage>{error}</ErrorMessage> : null}
    </>
  );
}
