import multiavatar from "@multiavatar/multiavatar/esm";

const FALLBACK_SEED = "FitAI-Athlete";
const DEFAULT_AVATAR_PNG_SIZE = 256;

export function generateMultiavatarSvg(seed: string): string {
  const cleanSeed = seed.trim() || FALLBACK_SEED;
  return multiavatar(cleanSeed);
}

export function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function generateRandomSeed(): string {
  return `fitai-${Math.random().toString(36).slice(2, 9)}-${Date.now().toString(36)}`;
}

/** Ensures explicit width/height on the root <svg> so Firefox/Safari rasterize it reliably. */
export function withExplicitSvgDimensions(svg: string, size: number): string {
  return svg.replace(/<svg\b([^>]*)>/, (match, attrs: string) => {
    const hasWidth = /\bwidth\s*=/.test(attrs);
    const hasHeight = /\bheight\s*=/.test(attrs);
    if (hasWidth && hasHeight) {
      return match;
    }
    const additions = `${hasWidth ? "" : ` width="${size}"`}${hasHeight ? "" : ` height="${size}"`}`;
    return `<svg${attrs}${additions}>`;
  });
}

/** Rasterizes the generated Multiavatar SVG to a PNG File for storage upload. */
export async function multiavatarToPngFile(
  seed: string,
  size = DEFAULT_AVATAR_PNG_SIZE,
): Promise<File | null> {
  if (typeof document === "undefined" || typeof Image === "undefined") {
    return null;
  }

  const sizedSvg = withExplicitSvgDimensions(generateMultiavatarSvg(seed), size);
  const svgBlob = new Blob([sizedSvg], { type: "image/svg+xml;charset=utf-8" });
  const objectUrl = URL.createObjectURL(svgBlob);

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Failed to decode Multiavatar SVG."));
      img.src = objectUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return null;
    }
    ctx.drawImage(image, 0, 0, size, size);

    const pngBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/png");
    });
    if (!pngBlob) {
      return null;
    }

    return new File([pngBlob], "avatar.png", { type: "image/png" });
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
