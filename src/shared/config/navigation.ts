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
  readonly labelKey: NavLabelKey;
  readonly icon: LucideIcon;
}

export const NAV_DESTINATIONS: readonly NavDestination[] = [
  { href: "/home", labelKey: "today", icon: Home },
  { href: "/nutrition", labelKey: "nutrition", icon: Salad },
  { href: "/roadmap", labelKey: "workout", icon: Dumbbell },
  { href: "/challenge", labelKey: "arena", icon: Swords },
  { href: "/community", labelKey: "community", icon: Users },
  { href: "/profile", labelKey: "profile", icon: UserRound },
] as const;

export const SIDEBAR_NAV_DESTINATIONS: readonly NavDestination[] = [
  { href: "/home", labelKey: "today", icon: Home },
  { href: "/nutrition", labelKey: "nutrition", icon: Salad },
  { href: "/roadmap", labelKey: "workout", icon: Dumbbell },
  { href: "/progress", labelKey: "progress", icon: TrendingUp },
  { href: "/challenge", labelKey: "arena", icon: Swords },
  { href: "/community", labelKey: "community", icon: Users },
  { href: "/profile", labelKey: "profile", icon: UserRound },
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
