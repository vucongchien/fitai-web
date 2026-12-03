import type { SoloMatchView } from "@fitai/contracts/contracts/core/solo_match/v1/message/match_message_pb";
import { router } from "expo-router";
import { Text, View } from "react-native";

import { Action, Body, colors, styles } from "../ui/primitives";
import { matchResult } from "./model";

export function MatchResult({ match, userId }: { match: SoloMatchView; userId?: string }) {
  const result = matchResult(match, userId);
  return (
    <>
      <Text accessibilityRole="header" style={styles.title}>
        {result.title}
      </Text>
      {match.status === "CANCELLED" ? (
        <Body>This match closed before both athletes completed the check-in.</Body>
      ) : (
        <>
          {result.players.map(({ name, score, percent }, index) => (
            <View key={index === 0 ? "self" : "opponent"} style={styles.row}>
              <Text style={styles.rowTitle}>
                {name}
                {index === 0 ? " (you)" : ""}
              </Text>
              <Body>
                {score.toLocaleString(undefined, { maximumFractionDigits: 1 })} {result.unit} ·{" "}
                {percent}% of total
              </Body>
              <View
                style={{
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: colors.border,
                  overflow: "hidden",
                }}
              >
                <View
                  style={{
                    width: `${percent}%`,
                    height: "100%",
                    backgroundColor: index === 0 ? colors.blue : colors.muted,
                  }}
                />
              </View>
            </View>
          ))}
        </>
      )}
      <Action
        title={match.status === "CANCELLED" ? "Back to Arena" : "Play again"}
        onPress={() => router.dismissTo("/arena")}
      />
      {match.status !== "CANCELLED" ? (
        <Action
          title="Open Community"
          variant="secondary"
          onPress={() => router.push("/community")}
        />
      ) : null}
    </>
  );
}
