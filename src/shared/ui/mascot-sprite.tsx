"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { useState } from "react";

import styles from "./mascot-sprite.module.css";

export function MascotSprite({
  children,
  className,
  src,
}: {
  children?: ReactNode;
  className: string;
  src: string;
}) {
  const [readySrc, setReadySrc] = useState<string>();

  return (
    <span aria-hidden="true" className={className} data-ready={readySrc === src || undefined}>
      <span className={styles.viewport} data-slot="mascot-sprite-viewport">
        <Image
          alt=""
          className={styles.atlas}
          height={224}
          loading="eager"
          onLoad={() => setReadySrc(src)}
          src={src}
          unoptimized
          width={1344}
        />
      </span>
      {children}
    </span>
  );
}
