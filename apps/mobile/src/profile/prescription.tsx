import type { WorkoutPrescription } from "@fitai/contracts/contracts/core/coaching/v1/message/coaching_messages_pb";
import { router } from "expo-router";
import { Text, View } from "react-native";

import { Action, Body, styles } from "../ui/primitives";

export function Prescription({ prescription }: { prescription?: WorkoutPrescription }) {
  const groups = [
    ["Warm-up", prescription?.warmUps],
    ["Main exercises", prescription?.mainExercises],
    ["Cool-down", prescription?.coolDowns],
  ] as const;
  if (!groups.some(([, exercises]) => exercises?.length))
    return <Body>No prescribed exercises yet.</Body>;
  return (
    <>
      {groups.map(([title, exercises]) =>
        exercises?.length ? (
          <View key={title} style={styles.field}>
            <Text accessibilityRole="header" style={styles.rowTitle}>
              {title}
            </Text>
            {exercises.map((exercise, index) => (
              <View key={`${index}:${exercise.exerciseId}`} style={styles.row}>
                <Text style={styles.label}>
                  {index + 1}. {exercise.exerciseName || "Exercise"}
                </Text>
                <Body>
                  {exercise.targetSets} sets ×{" "}
                  {exercise.durationSeconds > 0
                    ? `${exercise.durationSeconds}s`
                    : `${exercise.targetReps} reps`}
                  {exercise.targetWeight > 0 ? ` · ${exercise.targetWeight} kg` : ""}
                  {exercise.targetRpe > 0 ? ` · RPE ${exercise.targetRpe}` : ""}
                </Body>
                {exercise.restSetSec > 0 || exercise.restExerciseSec > 0 ? (
                  <Body>
                    {[
                      exercise.restSetSec > 0 && `${exercise.restSetSec}s between sets`,
                      exercise.restExerciseSec > 0 &&
                        `${exercise.restExerciseSec}s before the next exercise`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Body>
                ) : null}
                {exercise.notes ? <Body>{exercise.notes}</Body> : null}
                {exercise.exerciseId ? (
                  <Action
                    title={`Instructions: ${exercise.exerciseName || "exercise"}`}
                    variant="secondary"
                    onPress={() =>
                      router.push({
                        pathname: "/workout/[exerciseId]",
                        params: { exerciseId: exercise.exerciseId },
                      })
                    }
                  />
                ) : null}
              </View>
            ))}
          </View>
        ) : null,
      )}
    </>
  );
}
