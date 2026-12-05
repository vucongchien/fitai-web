"use client";

import { createContext, type ReactNode, use } from "react";

import { useAvatarAppearances } from "../model/use-avatar-appearances";
import { FramedAvatar } from "./framed-avatar";

const Appearances = createContext<ReturnType<typeof useAvatarAppearances> | null>(null);

export function AvatarAppearanceScope({
  userIds,
  children,
}: {
  userIds: readonly (string | undefined)[];
  children: ReactNode;
}) {
  const appearances = useAvatarAppearances(userIds);
  return <Appearances value={appearances}>{children}</Appearances>;
}

export function SyncedFramedAvatar({
  userId,
  ...props
}: Omit<React.ComponentProps<typeof FramedAvatar>, "frameKey"> & { userId: string }) {
  const appearances = use(Appearances);
  return <FramedAvatar {...props} frameKey={appearances?.get(userId.toLowerCase())?.frameKey} />;
}
