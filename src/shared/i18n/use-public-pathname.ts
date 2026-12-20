"use client";

import { usePathname } from "next/navigation";

import { stripLocalePrefix } from "./routing";

/** The path in the address bar; prerendered HTML sees the internal "/en/home" instead. */
export function usePublicPathname(): string {
  const pathname = usePathname() ?? "";
  return stripLocalePrefix(pathname) ?? pathname;
}
