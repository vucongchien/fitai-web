import type { LucideIcon } from "lucide-react";
import { Dumbbell, Home, Salad, Swords, TrendingUp, UserRound, Users } from "lucide-react";

export type NavLabelKey =
  | "today"
  | "nutrition"
  | "workout"
  | "progress"
  | "arena"
  | "community"
  | "profile";

export interface NavDestination {
  readonly href: string;
  readonly label: string;
  readonly labelKey: NavLabelKey;
  readonly icon: LucideIcon;
}

export const NAV_DESTINATIONS: readonly NavDestination[] = [
  { href: "/home", label: "Today", labelKey: "today", icon: Home },
  { href: "/nutrition", label: "Nutrition", labelKey: "nutrition", icon: Salad },
  { href: "/roadmap", label: "Workout", labelKey: "workout", icon: Dumbbell },
  { href: "/challenge", label: "Arena", labelKey: "arena", icon: Swords },
  { href: "/community", label: "Community", labelKey: "community", icon: Users },
  { href: "/profile", label: "Profile", labelKey: "profile", icon: UserRound },
] as const;

export const SIDEBAR_NAV_DESTINATIONS: readonly NavDestination[] = [
  { href: "/home", label: "Today", labelKey: "today", icon: Home },
  { href: "/nutrition", label: "Nutrition", labelKey: "nutrition", icon: Salad },
  { href: "/roadmap", label: "Workout", labelKey: "workout", icon: Dumbbell },
  { href: "/progress", label: "Progress", labelKey: "progress", icon: TrendingUp },
  { href: "/challenge", label: "Arena", labelKey: "arena", icon: Swords },
  { href: "/community", label: "Community", labelKey: "community", icon: Users },
  { href: "/profile", label: "Profile", labelKey: "profile", icon: UserRound },
] as const;

export function isNavDestinationActive(pathname: string, href: string): boolean {
  if (pathname === href || pathname.startsWith(`${href}/`)) {
    return true;
  }
  if (href === "/roadmap" && (pathname === "/schedule" || pathname.startsWith("/schedule/"))) {
    return true;
  }
  return false;
}
