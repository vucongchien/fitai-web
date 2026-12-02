import { Code, ConnectError } from "@connectrpc/connect";
import {
  BodySide,
  InjurySeverity,
  JointRegion,
} from "@fitai/contracts/contracts/supporting/exercise/v1/message/taxonomy_pb";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Alert, Text, View } from "react-native";

import { useAccountWrite } from "../api/use-account-write";
import { useAuth, useClients } from "../auth/provider";
import { Choice, Choices } from "../ui/choice";
import { ListScreen } from "../ui/list-screen";
import { Action, Body, ErrorMessage, Field, Loading, styles } from "../ui/primitives";

const label = (name: string) =>
  name
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (value) => value.toUpperCase());
const options = (values: Record<string, string | number>) =>
  Object.entries(values).filter(
    (item): item is [string, number] => typeof item[1] === "number" && item[1] > 0,
  );

export function Injuries({ onReloaded }: { onReloaded(): void }) {
  const clients = useClients();
  const { userId, sessionKey, accountSignal } = useAuth();
  const cache = useQueryClient();
  const key = [sessionKey, "injury-history"];
  async function read(signal?: AbortSignal) {
    const response = await clients.profile.getInjuryHistory({}, { signal });
    if (response.userId !== userId)
      throw new ConnectError(
        "Injury history could not be confirmed for this account.",
        Code.Unknown,
      );
    return response;
  }
  const history = useQuery({ queryKey: key, queryFn: ({ signal }) => read(signal), staleTime: 0 });
  const write = useAccountWrite();
  const [reporting, setReporting] = useState(false);
  const [region, setRegion] = useState(JointRegion.UNSPECIFIED);
  const [side, setSide] = useState(BodySide.BOTH);
  const [severity, setSeverity] = useState(InjurySeverity.MILD);
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  function saved(response: Awaited<ReturnType<typeof read>>) {
    cache.setQueryData(key, response);
    void cache.invalidateQueries({ queryKey: [sessionKey, "profile"] });
    void cache.invalidateQueries({ queryKey: [sessionKey, "generation"] });
    setMessage("Your injury history has been updated.");
    setNotes("");
    setReporting(false);
  }
  function report() {
    if (!region) {
      setError("Choose the affected joint region.");
      return;
    }
    setError("");
    setMessage("");
    void write.run(async (signal) => {
      const response = await clients.profile.reportInjury(
        { region, side, severity, notes: notes.trim() },
        { signal },
      );
      if (!response.success || !response.injuryId)
        throw new ConnectError("Injury report could not be confirmed.", Code.Unknown);
      const confirmed = await read(signal);
      if (
        !confirmed.injuries.some(
          (injury) => injury.injuryId === response.injuryId && !injury.isRecovered,
        )
      )
        throw new ConnectError(
          "The report is not visible yet. Reload history before reporting it again.",
          Code.Unknown,
        );
      return confirmed;
    }, saved);
  }
  function recover(injuryId: string) {
    Alert.alert(
      "Mark this injury recovered?",
      "Your coach will use this updated training constraint.",
      [
        { text: "Keep active", style: "cancel" },
        {
          text: "Mark recovered",
          onPress: () => {
            setError("");
            setMessage("");
            void write.run(async (signal) => {
              const result = await clients.profile.recoverInjury({ injuryId }, { signal });
              if (!result.success)
                throw new ConnectError("Recovery could not be confirmed.", Code.Unknown);
              const confirmed = await read(signal);
              if (
                !confirmed.injuries.some(
                  (injury) => injury.injuryId === injuryId && injury.isRecovered,
                )
              )
                throw new ConnectError(
                  "Recovery is not visible yet. Reload history before trying again.",
                  Code.Unknown,
                );
              return confirmed;
            }, saved);
          },
        },
      ],
    );
  }
  return (
    <ListScreen
      title="Injury history"
      data={history.data?.injuries ?? []}
      keyExtractor={(item) => item.injuryId}
      renderItem={({ item }) => (
        <View style={styles.row}>
          <Text style={styles.rowTitle}>
            {label(JointRegion[item.region] ?? "Region unavailable")}
          </Text>
          <Body>
            {label(BodySide[item.side] ?? "Side unavailable")} ·{" "}
            {label(InjurySeverity[item.severity] ?? "Severity unavailable")}
          </Body>
          {item.notes ? <Body>{item.notes}</Body> : null}
          <Body>
            {item.isRecovered
              ? `Recovered: ${item.recoveredAt || "Date unavailable"}`
              : `Active since ${item.reportedAt || "date unavailable"}`}
          </Body>
          {!item.isRecovered ? (
            <Action
              title="Mark recovered"
              variant="secondary"
              disabled={write.locked || history.isError}
              onPress={() => recover(item.injuryId)}
            />
          ) : null}
        </View>
      )}
      ListEmptyComponent={
        !history.isPending && !history.isError ? <Body>No reported injuries.</Body> : null
      }
    >
      {history.isPending ? <Loading label="Loading injury history…" /> : null}
      {history.isError ? (
        <ErrorMessage>Your injury history could not be loaded.</ErrorMessage>
      ) : null}
      {message ? <Body>{message}</Body> : null}
      {!reporting ? (
        <Action
          title="Report an injury"
          disabled={write.locked || !history.isSuccess}
          onPress={() => {
            setMessage("");
            setReporting(true);
          }}
        />
      ) : (
        <>
          <Choices title="Affected joint region">
            {options(JointRegion).map(([name, value]) => (
              <Choice
                key={name}
                label={label(name)}
                role="radio"
                selected={region === value}
                onPress={() => {
                  if (!write.locked) setRegion(value);
                }}
              />
            ))}
          </Choices>
          <Choices title="Side">
            {options(BodySide).map(([name, value]) => (
              <Choice
                key={name}
                label={label(name)}
                role="radio"
                selected={side === value}
                onPress={() => {
                  if (!write.locked) setSide(value);
                }}
              />
            ))}
          </Choices>
          <Choices title="Severity">
            {options(InjurySeverity).map(([name, value]) => (
              <Choice
                key={name}
                label={label(name)}
                role="radio"
                selected={severity === value}
                onPress={() => {
                  if (!write.locked) setSeverity(value);
                }}
              />
            ))}
          </Choices>
          <Field
            label="Injury notes"
            multiline
            value={notes}
            onChangeText={setNotes}
            editable={!write.locked}
          />
          <Action
            title={write.pending ? "Saving…" : "Save injury report"}
            disabled={write.locked || history.isError}
            onPress={report}
          />
        </>
      )}
      {error || write.error ? <ErrorMessage>{error || write.error}</ErrorMessage> : null}
      <Action
        title="Reload history & discard unsent report"
        variant="secondary"
        disabled={history.isFetching || write.pending}
        onPress={() => {
          void history.refetch().then((result) => {
            if (!accountSignal?.aborted && result.isSuccess) onReloaded();
          });
        }}
      />
    </ListScreen>
  );
}
