"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { useCallback, useState } from "react";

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

  const syncCachedLoad = useCallback(
    (img: HTMLImageElement | null) => {
      if (img?.complete && img.naturalWidth > 0) {
        setReadySrc(src);
      }
    },
    [src],
  );

  return (
    <span
      aria-hidden="true"
      className={`${className} pointer-events-none select-none`}
      data-ready={readySrc === src || undefined}
    >
      <span className={styles.viewport} data-slot="mascot-sprite-viewport">
        <Image
          alt=""
          className={styles.atlas}
          decoding="async"
          draggable={false}
          fetchPriority="high"
          height={224}
          loading="eager"
          onLoad={() => setReadySrc(src)}
          ref={syncCachedLoad}
          src={src}
          unoptimized
          width={1344}
        />
      </span>
      {children}
    </span>
  );
}
