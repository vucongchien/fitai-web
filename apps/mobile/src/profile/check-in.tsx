import {
  CheckInChoice,
  CheckInKind,
  type CheckIn,
} from "@fitai/contracts/contracts/core/coaching/v1/message/coaching_messages_pb";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Text, View } from "react-native";

import { mobileKeys } from "../api/query-keys";
import { optionalResult } from "../api/read-result";
import { useAccountWrite } from "../api/use-account-write";
import { useAuth, useClients } from "../auth/provider";
import { Action, Body, ErrorMessage, Loading, styles } from "../ui/primitives";

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function Answer({ checkIn }: { checkIn: CheckIn }) {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const cache = useQueryClient();
  const write = useAccountWrite();
  const [saved, setSaved] = useState(false);
  function respond(choice: CheckInChoice, moveTo?: number) {
    void write.run(
      (signal) =>
        clients.coaching.respondToCheckIn(
          { checkInId: checkIn.checkInId, choice, moveTo },
          { signal },
        ),
      () => {
        setSaved(true);
        void cache.invalidateQueries({ queryKey: [sessionKey, "check-in"] });
        void cache.invalidateQueries({ queryKey: mobileKeys.activeRoadmap(sessionKey) });
        void cache.invalidateQueries({ queryKey: mobileKeys.profile(sessionKey) });
        void cache.invalidateQueries({ queryKey: [sessionKey, "session-plan"] });
      },
    );
  }
  if (saved) return <Body>Check-in response saved. Your plan will update from the server.</Body>;
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.rowTitle}>
        A check-in from your coach
      </Text>
      {checkIn.kind === CheckInKind.MISSED_STREAK ? (
        <>
          <Body>
            Missed a few sessions? You can ease the next seven days or keep your current plan.
          </Body>
          <Action
            title="Ease the next seven days"
            disabled={write.locked}
            onPress={() => respond(CheckInChoice.EASE_NEXT_7_DAYS)}
          />
        </>
      ) : checkIn.kind === CheckInKind.STUCK_SLOT ? (
        <>
          <Body>
            Is {checkIn.slot} difficult to keep? Move this slot or remove it from your availability.
          </Body>
          {checkIn.moveOptions
            .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6)
            .map((day) => (
              <Action
                key={day}
                title={`Move slot to ${weekdays[day]}`}
                disabled={write.locked}
                onPress={() => respond(CheckInChoice.MOVE_SLOT, day)}
              />
            ))}
          {checkIn.canRemove ? (
            <Action
              title="Remove this workout slot"
              variant="danger"
              disabled={write.locked}
              onPress={() => respond(CheckInChoice.REMOVE_SLOT)}
            />
          ) : null}
        </>
      ) : (
        <Body>Your coach has a check-in waiting. Reload your plan for the latest options.</Body>
      )}
      <Action
        title="Keep my current plan"
        variant="secondary"
        disabled={write.locked}
        onPress={() => respond(CheckInChoice.KEEP)}
      />
      {write.error ? <ErrorMessage>{write.error}</ErrorMessage> : null}
    </View>
  );
}

export function CoachCheckIn() {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const result = useQuery({
    queryKey: [sessionKey, "check-in"],
    queryFn: ({ signal }) =>
      optionalResult(() => clients.coaching.getActiveCheckIn({}, { signal })),
  });
  return (
    <>
      {result.isPending ? (
        <Loading label="Checking for a coach check-in…" />
      ) : result.isError ? (
        <>
          <ErrorMessage>Could not load your coach check-in.</ErrorMessage>
          <Action
            title="Retry check-in"
            onPress={() => {
              void result.refetch();
            }}
          />
        </>
      ) : result.data?.checkIn ? (
        <Answer
          key={`${sessionKey}:${result.data.checkIn.checkInId}`}
          checkIn={result.data.checkIn}
        />
      ) : (
        <Body>No coach check-in waiting.</Body>
      )}
      <Action
        title="Reload check-in"
        variant="secondary"
        disabled={result.isFetching}
        onPress={() => {
          void result.refetch();
        }}
      />
    </>
  );
}
