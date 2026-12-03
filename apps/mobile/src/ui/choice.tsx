import { Check } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { SectionHeading } from "./primitives";
import { colors, fonts, radius, space } from "./theme";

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
      <View
        style={[
          choiceStyles.mark,
          role === "radio" && choiceStyles.radio,
          selected && choiceStyles.checked,
        ]}
      >
        {selected ? <Check size={14} color={colors.surface} strokeWidth={2.5} /> : null}
      </View>
    </Pressable>
  );
}

export function Choices({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={choiceStyles.group}>
      <SectionHeading title={title} />
      {children}
    </View>
  );
}

const choiceStyles = StyleSheet.create({
  group: { gap: space.sm },
  option: {
    minHeight: 52,
    padding: space.compact,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
    gap: space.compact,
  },
  selected: { borderColor: colors.blue, backgroundColor: colors.blueSoft },
  label: { flex: 1, color: colors.ink, fontFamily: fonts.body, fontSize: 16, lineHeight: 22 },
  mark: {
    width: 20,
    height: 20,
    borderWidth: 1,
    borderRadius: 4,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  radio: { borderRadius: radius.round },
  checked: { backgroundColor: colors.blue, borderColor: colors.blue },
});
