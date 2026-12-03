import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { FlatList, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth, useClients } from "../auth/provider";
import { dateRange, recentDays, titleCase } from "../nutrition/model";
import { historyQuery } from "../nutrition/queries";
import { Action, Body, ErrorMessage, Field, Loading, styles } from "../ui/primitives";

export default function NutritionHistoryScreen() {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const [range, setRange] = useState(() => recentDays(7));
  const [start, setStart] = useState(range.startDate);
  const [end, setEnd] = useState(range.endDate);
  const [error, setError] = useState("");
  const history = useQuery(historyQuery(clients, sessionKey, range));
  function apply() {
    try {
      setRange(dateRange(start, end));
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check the date range.");
    }
  }
  return (
    <SafeAreaView style={styles.safe} edges={["left", "right", "bottom"]}>
      <FlatList
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        data={history.data?.meals ?? []}
        keyExtractor={(item) => item.mealLogId}
        onRefresh={() => {
          void history.refetch();
        }}
        refreshing={history.isRefetching}
        ListHeaderComponent={
          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.title}>
              Meal history
            </Text>
            <Body>Inclusive UTC dates. Pull to refresh after a lost save response.</Body>
            <Field
              label="Start date (YYYY-MM-DD)"
              value={start}
              onChangeText={setStart}
              autoCapitalize="none"
            />
            <Field
              label="End date (YYYY-MM-DD)"
              value={end}
              onChangeText={setEnd}
              autoCapitalize="none"
            />
            {error ? <ErrorMessage>{error}</ErrorMessage> : null}
            <Action title="Apply dates" onPress={apply} />
            {history.isPending ? <Loading label="Loading meals…" /> : null}
            {history.isError ? (
              <>
                <ErrorMessage>Could not load meal history.</ErrorMessage>
                <Action
                  title="Retry history"
                  onPress={() => {
                    void history.refetch();
                  }}
                />
              </>
            ) : null}
            {!history.isPending && !history.isError && !history.data?.meals.length ? (
              <Body>No meals recorded in this range.</Body>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={styles.rowTitle}>{item.mealName}</Text>
            <Body>
              {titleCase(item.mealType)} · {item.loggedAt}
            </Body>
            <Body>
              {Math.round(item.calories)} kcal · P {Math.round(item.protein)} · C{" "}
              {Math.round(item.carbs)} · F {Math.round(item.fat)} g
            </Body>
          </View>
        )}
      />
    </SafeAreaView>
  );
}
