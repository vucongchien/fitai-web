import type { PeriodicMetric } from "@fitai/contracts/contracts/supporting/profile/v1/message/profile_messages_pb";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Polyline } from "react-native-svg";

import { Action, Body, colors, styles } from "../ui/primitives";
import { metricTrend, trendChart, type MetricName } from "./progress-model";
import { profileQuery } from "./queries";

export function ProgressTrend({ metrics }: { metrics: PeriodicMetric[] }) {
  const [field, setField] = useState<MetricName>("weightKg");
  const [days, setDays] = useState(90);
  const { sessionKey, userId } = useAuth();
  const profile = useQuery(profileQuery(useClients(), sessionKey));
  const owned = profile.data?.userId === userId ? profile.data : undefined;
  const goal = field === "weightKg" ? owned?.targetWeightKg : owned?.targetBodyFatPercent;
  const points = metricTrend(metrics, field, days);
  const { points: coordinates, goalY } = trendChart(points, goal);
  const first = points.at(0),
    last = points.at(-1);
  const end = coordinates.at(-1);
  const unit = field === "weightKg" ? "kg" : "%";
  const difference = first && last ? last.value - first.value : undefined;
  return (
    <View style={styles.section}>
      <Text style={styles.rowTitle}>Your measurement trend</Text>
      <View style={local.options}>
        <Action
          title="Weight"
          variant={field === "weightKg" ? "primary" : "secondary"}
          onPress={() => setField("weightKg")}
        />
        <Action
          title="Body fat"
          variant={field === "bodyFatPercent" ? "primary" : "secondary"}
          onPress={() => setField("bodyFatPercent")}
        />
      </View>
      <View style={local.options}>
        {[30, 90, 0].map((value) => (
          <Action
            key={value}
            title={value ? `${value} days` : "All records"}
            variant={value === days ? "primary" : "secondary"}
            onPress={() => setDays(value)}
          />
        ))}
      </View>
      {first && last && end ? (
        <>
          <Body>
            Latest: {last.value.toFixed(1)} {unit}
          </Body>
          {goalY !== undefined ? (
            <Body>
              Goal {goal?.toFixed(1)} {unit}
            </Body>
          ) : null}
          {points.length > 1 && difference !== undefined ? (
            <Body>
              Change in this range: {difference > 0 ? "+" : ""}
              {difference.toFixed(1)} {field === "weightKg" ? "kg" : "percentage points"}
            </Body>
          ) : (
            <Body>Add another measurement to see your change.</Body>
          )}
          <View
            accessible
            accessibilityLabel={`${field === "weightKg" ? "Weight" : "Body fat"} chart. ${points.length} measurements. Latest ${last.value.toFixed(1)} ${unit}.`}
          >
            <Svg viewBox="0 0 320 144" width="100%" height={144} accessible={false}>
              {[12, 72, 132].map((y) => (
                <Line key={y} x1={12} x2={308} y1={y} y2={y} stroke={colors.border} />
              ))}
              {goalY !== undefined ? (
                <Line
                  x1={12}
                  x2={308}
                  y1={goalY}
                  y2={goalY}
                  stroke={colors.green}
                  strokeDasharray={[6, 4]}
                />
              ) : null}
              <Polyline
                points={coordinates
                  .map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`)
                  .join(" ")}
                fill="none"
                stroke={colors.blue}
                strokeWidth={3}
              />
              <Circle cx={end.x} cy={end.y} r={5} fill={colors.blue} />
            </Svg>
          </View>
          <Body>
            {new Date(coordinates[0]!.time).toLocaleDateString()} –{" "}
            {new Date(last.time).toLocaleDateString()}
          </Body>
          {points.length > 120 ? (
            <Body>Chart shows the latest 120 measurements in this range.</Body>
          ) : null}
        </>
      ) : (
        <Body>No measurements for this metric and date range.</Body>
      )}
    </View>
  );
}

const local = StyleSheet.create({ options: { flexDirection: "row", flexWrap: "wrap", gap: 8 } });
import { useAuth, useClients } from "../auth/provider";
