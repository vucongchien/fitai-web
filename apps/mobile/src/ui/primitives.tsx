import type { PropsWithChildren, ReactNode } from "react";
import { useState } from "react";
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

import { colors, fonts, radius, space } from "./theme";

export { colors, fonts } from "./theme";

export function PageHeading({ title, description }: { title: string; description?: string }) {
  return (
    <View style={styles.heading}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {description ? <Body>{description}</Body> : null}
    </View>
  );
}

export function SectionHeading({ title, description }: { title: string; description?: string }) {
  return (
    <View style={styles.heading}>
      <Text accessibilityRole="header" style={styles.rowTitle}>
        {title}
      </Text>
      {description ? <Body>{description}</Body> : null}
    </View>
  );
}

export function Screen({
  title,
  description,
  children,
  beforeTitle,
}: PropsWithChildren<{ title?: string; description?: string; beforeTitle?: ReactNode }>) {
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
          {title ? <PageHeading title={title} description={description} /> : null}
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
    <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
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
  variant?: "primary" | "secondary" | "quiet" | "danger";
}) {
  const filled = variant === "primary" || variant === "danger";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        filled && styles.filledButton,
        variant === "secondary" && styles.secondaryButton,
        variant === "quiet" && styles.quietButton,
        variant === "danger" && styles.dangerButton,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          filled && styles.filledButtonText,
          variant === "quiet" && styles.quietButtonText,
          disabled && styles.disabledButtonText,
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

export function Field({
  label,
  trailing,
  onFocus,
  onBlur,
  style,
  ...props
}: TextInputProps & { label: string; trailing?: ReactNode }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={{ position: "relative" }}>
        <TextInput
          {...props}
          accessibilityLabel={label}
          accessibilityState={{ ...props.accessibilityState, disabled: props.editable === false }}
          placeholderTextColor={colors.muted}
          selectionColor={colors.blue}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            props.multiline && styles.multiline,
            trailing ? { paddingEnd: 60 } : undefined,
            style,
            focused && styles.focusedInput,
            props.editable === false && styles.disabledInput,
          ]}
        />
        {trailing ? <View style={styles.inputAccessory}>{trailing}</View> : null}
      </View>
    </View>
  );
}

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: {
    paddingHorizontal: space.gutter,
    paddingTop: space.md,
    gap: space.lg,
    paddingBottom: space.xl,
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
  },
  section: { gap: space.md },
  heading: { gap: space.sm },
  title: {
    color: colors.ink,
    fontFamily: fonts.display,
    fontSize: 35,
    fontWeight: "700",
    letterSpacing: -1.1,
    lineHeight: 39,
  },
  body: { color: colors.muted, fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  error: {
    color: colors.danger,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.input,
    padding: space.compact,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
  },
  loading: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.compact,
    minHeight: 52,
    paddingVertical: space.sm,
  },
  button: {
    minHeight: 48,
    borderRadius: radius.input,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: space.sm,
    paddingVertical: space.compact,
    paddingHorizontal: space.md,
  },
  filledButton: { minHeight: 56, backgroundColor: colors.blue },
  pressed: { opacity: 0.78 },
  disabled: { backgroundColor: colors.subtle, borderColor: colors.divider },
  disabledButtonText: { color: colors.muted },
  secondaryButton: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  quietButton: { alignSelf: "flex-start", paddingHorizontal: space.xs },
  quietButtonText: { color: colors.blue },
  dangerButton: { backgroundColor: colors.danger },
  buttonText: {
    color: colors.ink,
    fontFamily: fonts.body,
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
    flexShrink: 1,
  },
  filledButtonText: { color: colors.surface },
  field: { gap: space.sm },
  label: {
    color: colors.ink,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.ink,
    minHeight: 52,
    borderRadius: radius.input,
    paddingHorizontal: space.compact,
    paddingVertical: space.compact,
    fontSize: 16,
    fontFamily: fonts.body,
  },
  focusedInput: { borderColor: colors.blue, outlineColor: colors.blue, outlineWidth: 1 },
  disabledInput: { backgroundColor: colors.subtle, color: colors.muted },
  multiline: { minHeight: 96, textAlignVertical: "top" },
  inputAccessory: { position: "absolute", end: 2, top: 2 },
  row: {
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    paddingVertical: space.md,
    gap: space.sm,
  },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.surface,
    borderColor: colors.divider,
    borderWidth: 1,
    padding: space.md,
    gap: space.md,
  },
  rowTitle: {
    color: colors.ink,
    fontFamily: fonts.display,
    fontWeight: "700",
    fontSize: 20,
    lineHeight: 24,
    letterSpacing: -0.4,
  },
});
