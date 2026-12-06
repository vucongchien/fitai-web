import { afterEach, describe, expect, it, vi } from "vitest";

import {
  generateMultiavatarSvg,
  generateRandomSeed,
  multiavatarToPngFile,
  svgToDataUri,
  withExplicitSvgDimensions,
} from "@/features/auth/model/use-multiavatar";

describe("multiavatar helper", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("generates a valid SVG string from a seed", () => {
    const svg = generateMultiavatarSvg("Nguyen An");
    expect(svg).toContain("<svg");
    expect(svg).toContain("</svg>");
    expect(svg).toContain("xmlns");
  });

  it("handles empty or whitespace strings with a safe fallback", () => {
    const svgEmpty = generateMultiavatarSvg("");
    const svgSpace = generateMultiavatarSvg("   ");
    expect(svgEmpty).toContain("<svg");
    expect(svgSpace).toContain("<svg");
  });

  it("generates different avatars for different seeds", () => {
    const svgA = generateMultiavatarSvg("User A");
    const svgB = generateMultiavatarSvg("User B");
    expect(svgA).not.toEqual(svgB);
  });

  it("generates identical avatars for identical seeds (deterministic)", () => {
    const svg1 = generateMultiavatarSvg("Consistent User");
    const svg2 = generateMultiavatarSvg("Consistent User");
    expect(svg1).toBe(svg2);
  });

  it("converts SVG string to a safe data URI", () => {
    const svg = generateMultiavatarSvg("Test");
    const dataUri = svgToDataUri(svg);
    expect(dataUri.startsWith("data:image/svg+xml;utf8,")).toBe(true);
  });

  it("generates non-empty random seeds", () => {
    const seed1 = generateRandomSeed();
    const seed2 = generateRandomSeed();
    expect(seed1).toBeTruthy();
    expect(seed2).toBeTruthy();
    expect(seed1).not.toBe(seed2);
  });

  it("injects explicit width and height when root <svg> omits them", () => {
    const sized = withExplicitSvgDimensions('<svg viewBox="0 0 231 231"><path /></svg>', 256);
    expect(sized).toContain('width="256"');
    expect(sized).toContain('height="256"');
  });

  it("preserves existing width and height attributes on root <svg>", () => {
    const input = '<svg width="100" height="100" viewBox="0 0 100 100"></svg>';
    expect(withExplicitSvgDimensions(input, 256)).toBe(input);
  });

  it("rasterizes Multiavatar SVG into a PNG File and revokes its object URL", async () => {
    const createObjectURL = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:svg-preview");
    const revokeObjectURL = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    const drawImage = vi.fn();
    const pngBlob = new Blob(["fake-png-bytes"], { type: "image/png" });
    const mockCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ({ drawImage })),
      toBlob: vi.fn((cb: (blob: Blob | null) => void) => cb(pngBlob)),
    };
    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tagName: string) =>
      tagName === "canvas"
        ? (mockCanvas as unknown as HTMLCanvasElement)
        : origCreateElement(tagName),
    );

    class FakeImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    vi.stubGlobal("Image", FakeImage);

    const file = await multiavatarToPngFile("Nguyen An", 256);

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:svg-preview");
    expect(mockCanvas.width).toBe(256);
    expect(mockCanvas.height).toBe(256);
    expect(drawImage).toHaveBeenCalledTimes(1);
    expect(file).toBeInstanceOf(File);
    expect(file?.name).toBe("avatar.png");
    expect(file?.type).toBe("image/png");

    vi.unstubAllGlobals();
  });

  it("returns null gracefully when canvas 2D context is unavailable", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:svg-preview");
    const revokeObjectURL = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    const mockCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => null),
    };
    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tagName: string) =>
      tagName === "canvas"
        ? (mockCanvas as unknown as HTMLCanvasElement)
        : origCreateElement(tagName),
    );

    class FakeImage {
      onload: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    vi.stubGlobal("Image", FakeImage);

    const file = await multiavatarToPngFile("Nguyen An");

    expect(file).toBeNull();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:svg-preview");

    vi.unstubAllGlobals();
  });
});
