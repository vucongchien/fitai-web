import Image from "next/image";

import { cn } from "@/shared/lib/cn";

import styles from "./framed-avatar.module.css";

interface FramedAvatarProps {
  name: string;
  src?: string;
  alt?: string;
  frameKey?: string;
  size: "compact" | "small" | "medium" | "profile";
  className?: string;
}

export function FramedAvatar({
  name,
  src,
  alt = "",
  frameKey,
  size,
  className,
}: FramedAvatarProps) {
  const imageSizes = size === "profile" ? "(min-width: 640px) 96px, 80px" : "48px";
  const initials = name
    .trim()
    .split(/\s+/u)
    .slice(0, 2)
    .map(([initial]) => initial)
    .join("")
    .toUpperCase();
  return (
    <span
      className={cn(styles.avatar, styles[size], className)}
      data-avatar-frame={frameKey === "relay" ? "relay" : undefined}
    >
      <span className={styles.portrait}>
        {src ? (
          <Image
            src={src}
            alt={alt}
            fill
            sizes={imageSizes}
            className={styles.image}
            unoptimized={src.includes("ui-avatars.com")}
          />
        ) : (
          <span aria-hidden="true">{initials}</span>
        )}
      </span>
    </span>
  );
}
