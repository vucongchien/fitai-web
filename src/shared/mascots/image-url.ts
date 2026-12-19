import type { StaticImageData } from "next/image";

export function imageUrl(image: StaticImageData | string): string {
  return typeof image === "string" ? image : image.src;
}
