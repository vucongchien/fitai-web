import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fonts } from "./primitives";

export function Choice({
  label,
  selected,
  onPress,
  role = "checkbox",
}: {
  label: string;
  selected: boolean;
  onPress(): void;
  role?: "checkbox" | "radio";
}) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        choiceStyles.option,
        selected && choiceStyles.selected,
        pressed && { opacity: 0.8 },
      ]}
    >
      <Text style={choiceStyles.label}>{label}</Text>
      {selected ? <Text style={choiceStyles.status}>Selected</Text> : null}
    </Pressable>
  );
}

export function Choices({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={choiceStyles.group}>
      <Text accessibilityRole="header" style={choiceStyles.heading}>
        {title}
      </Text>
      {children}
    </View>
  );
}

const choiceStyles = StyleSheet.create({
  group: { gap: 8 },
  heading: {
    fontSize: 18,
    fontFamily: fonts.body,
    fontWeight: "600",
    color: colors.ink,
    marginBottom: 4,
  },
  option: {
    minHeight: 52,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  selected: { borderColor: colors.blue, backgroundColor: colors.blueSoft },
  label: { flexGrow: 1, flexShrink: 1, color: colors.ink, fontFamily: fonts.body, fontSize: 16 },
  status: { color: colors.blue, fontFamily: fonts.body, fontSize: 14, fontWeight: "600" },
});
