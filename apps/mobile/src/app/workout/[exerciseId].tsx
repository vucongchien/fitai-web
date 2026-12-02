import { useQuery } from "@tanstack/react-query";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";

import { mobileKeys } from "../../api/query-keys";
import { useAuth, useClients } from "../../auth/provider";
import { Action, Body, ErrorMessage, Loading, Screen } from "../../ui/primitives";
import { ExerciseMedia } from "../../workout/exercise-media";

export default function ExerciseScreen() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const clients = useClients();
  const { sessionKey, accountSignal } = useAuth();
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const speech = useRef<AbortController | undefined>(undefined);
  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      speech.current = controller;
      return () => {
        controller.abort();
        void import("expo-speech").then(({ stop }) => stop()).catch(() => undefined);
      };
    }, []),
  );
  const exercise = useQuery({
    queryKey: [sessionKey, "exercise", exerciseId],
    queryFn: ({ signal }) => clients.exercises.getExercise({ id: exerciseId }, { signal }),
  });
  const active = useQuery({
    queryKey: mobileKeys.activeWorkout(sessionKey),
    queryFn: ({ signal }) => clients.workouts.getActiveWorkoutSession({}, { signal }),
    staleTime: 0,
  });

  async function start() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const current = await clients.workouts.getActiveWorkoutSession({}, { signal: accountSignal });
      if (current.session) {
        router.replace({
          pathname: "/session/[sessionId]",
          params: { sessionId: current.session.sessionId },
        });
        return;
      }
      const created = await clients.coaching.createAdhocSessionPlan(
        { exerciseIds: [exerciseId] },
        { signal: accountSignal },
      );
      const planId = created.sessionPlan?.sessionPlanId;
      if (!planId) throw new Error("The server did not return a session plan.");
      const started = await clients.workouts.startWorkoutSession(
        { planId },
        { signal: accountSignal },
      );
      if (!started.sessionId) throw new Error("The server did not return a session.");
      router.replace({
        pathname: "/session/[sessionId]",
        params: { sessionId: started.sessionId },
      });
    } catch {
      if (accountSignal?.aborted) return;
      await active.refetch();
      setError(
        "The workout could not be started. Check for a running session before trying again. A completed health profile and training plan may be required.",
      );
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  const info = exercise.data?.exercise;
  return (
    <Screen title={info?.name || "Exercise"}>
      {exercise.isPending || active.isPending ? (
        <Loading label="Loading exercise and session…" />
      ) : null}
      {exercise.isError || active.isError ? (
        <>
          <ErrorMessage>
            Could not load this exercise. Check your connection and retry.
          </ErrorMessage>
          <Action
            title="Retry"
            onPress={() => {
              void exercise.refetch();
              void active.refetch();
            }}
          />
        </>
      ) : null}
      {info ? (
        <>
          <ExerciseMedia exercise={info} />
          {info.instructions.map((instruction, index) => (
            <Body key={`${index}:${instruction}`}>{instruction}</Body>
          ))}
          {info.instructions.length ? (
            <Action
              title="Read instructions aloud"
              variant="secondary"
              onPress={() => {
                const lifetime = speech.current?.signal;
                void import("expo-speech")
                  .then(async ({ maxSpeechInputLength, speak, stop }) => {
                    await stop();
                    if (!lifetime || lifetime.aborted || accountSignal?.aborted) return;
                    info.instructions.forEach((instruction) =>
                      speak(instruction.slice(0, maxSpeechInputLength)),
                    );
                  })
                  .catch(() => setError("Voice instructions are unavailable on this device."));
              }}
            />
          ) : null}
          <Body>Record your result and weight after each set.</Body>
        </>
      ) : !exercise.isPending && !exercise.isError ? (
        <Body>This exercise is unavailable.</Body>
      ) : null}
      {error ? <ErrorMessage>{error}</ErrorMessage> : null}
      {active.data?.session ? (
        <Action
          title="Resume running workout"
          disabled={pending}
          onPress={() =>
            router.replace({
              pathname: "/session/[sessionId]",
              params: { sessionId: active.data.session!.sessionId },
            })
          }
        />
      ) : (
        <Action
          title={pending ? "Starting workout…" : "Start manual workout"}
          disabled={pending || !info || active.isPending || active.isError}
          onPress={() => {
            void start();
          }}
        />
      )}
    </Screen>
  );
}
