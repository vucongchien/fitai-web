import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fonts } from "../ui/primitives";

export function SocialTabs<Value extends string>({
  value,
  options,
  onChange,
}: {
  value: Value;
  options: readonly { value: Value; label: string }[];
  onChange(value: Value): void;
}) {
  return (
    <View accessibilityRole="tablist" style={sheet.bar}>
      {options.map((option) => (
        <Pressable
          key={option.value}
          accessibilityRole="tab"
          accessibilityLabel={option.label}
          accessibilityState={{ selected: option.value === value }}
          onPress={() => onChange(option.value)}
          style={sheet.tab}
        >
          <Text style={[sheet.label, option.value === value && sheet.selected]}>
            {option.label}
          </Text>
          {option.value === value ? <View style={sheet.indicator} /> : null}
        </Pressable>
      ))}
    </View>
  );
}

const sheet = StyleSheet.create({
  bar: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: colors.border },
  tab: {
    flex: 1,
    minHeight: 48,
    padding: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  indicator: {
    position: "absolute",
    bottom: 0,
    height: 3,
    width: 40,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    backgroundColor: colors.blue,
  },
  label: {
    fontFamily: fonts.body,
    fontSize: 15,
    fontWeight: "600",
    color: colors.muted,
    textAlign: "center",
  },
  selected: { color: colors.ink, fontWeight: "600" },
});
