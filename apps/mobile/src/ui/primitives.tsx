import type { PropsWithChildren, ReactNode } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export const colors = {
  paper: "#FFFFFF",
  surface: "#FFFFFF",
  ink: "#101214",
  muted: "#50565C",
  border: "#C9CDD1",
  blue: "#4B57F2",
  blueSoft: "#EEF0FF",
  coral: "#FF5A47",
  green: "#14834C",
  danger: "#C92F42",
} as const;

export const fonts = { display: "FitaiDisplay", body: "FitaiBody" } as const;

export function Screen({
  title,
  children,
  beforeTitle,
}: PropsWithChildren<{ title?: string; beforeTitle?: ReactNode }>) {
  return (
    <SafeAreaView style={styles.safe} edges={["left", "right", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.safe}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {beforeTitle}
          {title ? (
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
          ) : null}
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Body({ children }: PropsWithChildren) {
  return <Text style={styles.body}>{children}</Text>;
}

export function ErrorMessage({ children }: PropsWithChildren) {
  return (
    <Text accessibilityRole="alert" style={styles.error}>
      {children}
    </Text>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <View style={styles.loading} accessibilityLiveRegion="polite">
      <ActivityIndicator color={colors.blue} />
      <Body>{label}</Body>
    </View>
  );
}

export function Action({
  title,
  onPress,
  disabled = false,
  variant = "primary",
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "danger";
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === "secondary" && styles.secondaryButton,
        variant === "danger" && styles.dangerButton,
        pressed && styles.pressed,
        disabled && (variant === "secondary" ? styles.disabledSecondary : styles.disabled),
      ]}
    >
      <Text style={[styles.buttonText, variant === "secondary" && styles.secondaryButtonText]}>
        {title}
      </Text>
    </Pressable>
  );
}

export function Field({
  label,
  trailing,
  ...props
}: TextInputProps & { label: string; trailing?: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={{ position: "relative" }}>
        <TextInput
          {...props}
          accessibilityLabel={label}
          placeholderTextColor={colors.muted}
          selectionColor={colors.blue}
          style={[styles.input, trailing ? { paddingRight: 60 } : undefined]}
        />
        {trailing ? (
          <View style={{ position: "absolute", right: 2, top: 2 }}>{trailing}</View>
        ) : null}
      </View>
    </View>
  );
}

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: {
    padding: 20,
    gap: 20,
    paddingBottom: 36,
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
  },
  section: { gap: 20 },
  title: {
    color: colors.ink,
    fontFamily: fonts.display,
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: -0.8,
    lineHeight: 36,
  },
  body: { color: colors.muted, fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  error: { color: colors.danger, fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  loading: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 16 },
  button: {
    backgroundColor: colors.blue,
    minHeight: 48,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    padding: 12,
  },
  pressed: { opacity: 0.85 },
  disabled: { backgroundColor: colors.muted },
  disabledSecondary: { backgroundColor: "#C9CDD1" },
  secondaryButton: { backgroundColor: "#F3F4F6", borderWidth: 1, borderColor: colors.border },
  secondaryButtonText: { color: colors.ink },
  dangerButton: { backgroundColor: colors.danger },
  buttonText: {
    color: colors.surface,
    fontFamily: fonts.body,
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  field: { gap: 8 },
  label: { color: colors.ink, fontFamily: fonts.body, fontSize: 16, fontWeight: "600" },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.ink,
    minHeight: 52,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 16,
    fontFamily: fonts.body,
  },
  row: { borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 18, gap: 8 },
  rowTitle: {
    color: colors.ink,
    fontFamily: fonts.body,
    fontWeight: "600",
    fontSize: 18,
    lineHeight: 24,
  },
});
