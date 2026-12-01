import type { GetNutritionSummaryResponse } from "@fitai/contracts/contracts/core/nutrition/v1/message/nutrition_messages_pb";
import { Beef, Droplet, Salad, Wheat } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { Body, colors, fonts } from "../ui/primitives";

export function DailySummary({
  summary,
  day,
}: {
  summary: GetNutritionSummaryResponse;
  day: string;
}) {
  const consumed = Math.round(summary.consumedCalories);
  const target = Math.round(summary.targetCalories);
  const fraction = target > 0 ? Math.max(0, Math.min(1, consumed / target)) : 0;
  const macros = summary.consumedMacros;
  return (
    <View style={sheet.hero}>
      <View
        style={sheet.ring}
        accessible
        accessibilityLabel={`${consumed} kcal consumed${target > 0 ? ` against a ${target} kcal target` : "; no calorie target set"}`}
      >
        <Svg width={120} height={120} viewBox="0 0 120 120" accessible={false}>
          <Circle cx="60" cy="60" r="50" fill="none" stroke="#E9F1EC" strokeWidth="8" />
          {fraction > 0 ? (
            <Circle
              cx="60"
              cy="60"
              r="50"
              fill="none"
              stroke={colors.green}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={Math.PI * 100}
              strokeDashoffset={Math.PI * 100 * (1 - fraction)}
              rotation="-90"
              origin="60,60"
            />
          ) : null}
        </Svg>
        <View style={sheet.ringIcon}>
          <Salad size={34} color={colors.green} strokeWidth={1.8} />
        </View>
      </View>
      <Body>{day} · UTC</Body>
      <Text style={sheet.value}>
        {consumed.toLocaleString("en-US")} <Text style={sheet.unit}>kcal</Text>
      </Text>
      <Body>
        {target > 0
          ? `Target ${target.toLocaleString("en-US")} kcal / day`
          : "No calorie target set"}
      </Body>
      {macros ? (
        <View style={sheet.stats}>
          {[
            {
              label: "Protein",
              value: macros.proteinGrams,
              target: summary.targetMacros?.proteinGrams,
              icon: Beef,
            },
            {
              label: "Carbs",
              value: macros.carbGrams,
              target: summary.targetMacros?.carbGrams,
              icon: Wheat,
            },
            {
              label: "Fat",
              value: macros.fatGrams,
              target: summary.targetMacros?.fatGrams,
              icon: Droplet,
            },
          ].map(({ label, value, target, icon: Icon }) => (
            <View key={label} style={sheet.stat}>
              <Icon size={18} color={colors.green} />
              <Text style={sheet.statValue}>{Math.round(value)} g</Text>
              <Text style={sheet.label}>{label}</Text>
              {target !== undefined ? (
                <Text style={sheet.label}>of {Math.round(target)} g</Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : (
        <Body>Macro totals are unavailable.</Body>
      )}
    </View>
  );
}

const sheet = StyleSheet.create({
  hero: { alignItems: "center", gap: 8, paddingTop: 8, paddingBottom: 4 },
  ring: { width: 120, height: 120, marginBottom: 8 },
  ringIcon: { position: "absolute", inset: 0, alignItems: "center", justifyContent: "center" },
  value: {
    fontFamily: fonts.display,
    fontSize: 42,
    lineHeight: 50,
    fontWeight: "700",
    letterSpacing: -1,
    color: colors.ink,
    fontVariant: ["tabular-nums"],
  },
  unit: {
    fontFamily: fonts.body,
    fontSize: 17,
    fontWeight: "400",
    letterSpacing: 0,
    color: colors.muted,
  },
  stats: {
    flexDirection: "row",
    flexWrap: "wrap",
    width: "100%",
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
    marginTop: 16,
    paddingVertical: 16,
    gap: 12,
    justifyContent: "space-around",
  },
  stat: { minWidth: 72, alignItems: "center", gap: 6 },
  statValue: {
    fontFamily: fonts.body,
    fontSize: 18,
    fontWeight: "600",
    color: colors.ink,
    fontVariant: ["tabular-nums"],
  },
  label: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
});
