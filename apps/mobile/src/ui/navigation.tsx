import { router, usePathname, type Href } from "expo-router";
import {
  ArrowRight,
  Bell,
  ChevronRight,
  Search,
  Swords,
  type LucideIcon,
} from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Ellipse, Path, Rect } from "react-native-svg";

import { colors, fonts, radius, space } from "./theme";

export function Mascot({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}>
      <Ellipse cx="50" cy="92" rx="30" ry="5.5" fill="#101214" opacity="0.1" />
      <Rect x="22" y="24" width="56" height="64" rx="28" fill={colors.blue} />
      <Path
        d="M22 60 C22 75 34 88 50 88 C66 88 78 75 78 60 L78 68 C78 80 66 88 50 88 C34 88 22 80 22 68 Z"
        fill="#3945DC"
      />
      <Rect x="21" y="26" width="58" height="15" rx="5" fill={colors.coral} />
      <Path
        d="M21 38 L79 38 L79 41 C79 43 76 44 74 44 L26 44 C24 44 21 43 21 41 Z"
        fill="#E04635"
      />
      <Path d="M51 29 L47 34 L50 34 L48 39 L54 33 L51 33 Z" fill="white" />
      <Ellipse cx="39" cy="52" rx="8" ry="9" fill="white" />
      <Ellipse cx="40" cy="52" rx="5" ry="6" fill={colors.ink} />
      <Circle cx="42" cy="49" r="2.2" fill="white" />
      <Circle cx="38" cy="54" r="1.1" fill="white" />
      <Ellipse cx="61" cy="52" rx="8" ry="9" fill="white" />
      <Ellipse cx="60" cy="52" rx="5" ry="6" fill={colors.ink} />
      <Circle cx="62" cy="49" r="2.2" fill="white" />
      <Circle cx="58" cy="54" r="1.1" fill="white" />
      <Circle cx="28" cy="58" r="4" fill={colors.coral} opacity="0.4" />
      <Circle cx="72" cy="58" r="4" fill={colors.coral} opacity="0.4" />
      <Path
        d="M44 64 Q50 70 56 64"
        fill="none"
        stroke="white"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <Circle cx="18" cy="62" r="7" fill={colors.blue} />
      <Circle cx="82" cy="62" r="7" fill={colors.blue} />
    </Svg>
  );
}

export function Brand() {
  return (
    <View style={nav.brand} accessibilityLabel="FITAI">
      <Mascot size={34} />
      <Text style={nav.wordmark}>
        FIT<Text style={nav.ai}>AI</Text>
      </Text>
    </View>
  );
}

export function IconButton({
  label,
  icon: Icon,
  onPress,
  disabled,
}: {
  label: string;
  icon: LucideIcon;
  disabled?: boolean;
  onPress(): void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [nav.iconButton, pressed && nav.pressed]}
    >
      <Icon size={20} color={colors.ink} strokeWidth={1.8} />
    </Pressable>
  );
}

export function HeaderActions() {
  const pathname = usePathname();
  const community = pathname === "/community";
  const showSearch = community || pathname === "/";
  return (
    <View style={nav.headerActions}>
      {showSearch ? (
        <IconButton
          label={community ? "Search community" : "Search exercises"}
          icon={Search}
          onPress={() => router.push(community ? "/community-search" : "/exercises")}
        />
      ) : null}
      <IconButton label="Notifications" icon={Bell} onPress={() => router.push("/notifications")} />
    </View>
  );
}

export function NavigationRow({
  title,
  description,
  icon: Icon,
  href,
  appearance = "row",
}: {
  title: string;
  description?: string;
  icon: LucideIcon;
  href: Href;
  appearance?: "row" | "card";
}) {
  const card = appearance === "card";
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(href)}
      style={({ pressed }) => [nav.row, card && nav.card, pressed && nav.pressed]}
    >
      <View style={[nav.rowIcon, card && nav.cardIcon]}>
        <Icon size={20} strokeWidth={1.8} color={card ? colors.blue : colors.ink} />
      </View>
      <View style={nav.rowCopy}>
        <Text style={nav.rowTitle}>{title}</Text>
        {description ? <Text style={nav.description}>{description}</Text> : null}
      </View>
      {card ? (
        <ArrowRight size={18} color={colors.ink} />
      ) : (
        <ChevronRight size={18} color={colors.muted} />
      )}
    </Pressable>
  );
}

export function ArenaEntry() {
  return (
    <NavigationRow
      title="Solo Challenge Arena"
      description="Find an opponent or challenge a friend."
      icon={Swords}
      href="/arena"
      appearance="card"
    />
  );
}

const nav = StyleSheet.create({
  brand: { flexDirection: "row", alignItems: "center", gap: 3 },
  wordmark: {
    fontFamily: fonts.display,
    fontSize: 24,
    fontWeight: "700",
    color: colors.ink,
    letterSpacing: -0.8,
  },
  ai: { color: colors.blue },
  headerActions: { flexDirection: "row", gap: space.xs },
  iconButton: {
    minHeight: 48,
    minWidth: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.round,
  },
  pressed: { backgroundColor: colors.blueSoft },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.compact,
    paddingVertical: space.compact,
    minHeight: 64,
    borderBottomColor: colors.divider,
    borderBottomWidth: 1,
  },
  card: {
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.hero,
    padding: space.md,
    backgroundColor: colors.surface,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.input,
    backgroundColor: colors.subtle,
    alignItems: "center",
    justifyContent: "center",
  },
  cardIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.surface,
    backgroundColor: colors.blueSoft,
  },
  rowCopy: { flex: 1, minWidth: 0, gap: space.xs },
  rowTitle: {
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 21,
    fontWeight: "600",
    color: colors.ink,
  },
  description: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.muted },
});
