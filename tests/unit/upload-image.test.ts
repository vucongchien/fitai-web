import { afterEach, describe, expect, it, vi } from "vitest";

import { imageFileProblem, uploadImage } from "@/shared/lib/upload-image";

const png = (bytes = 10) => new File([new Uint8Array(bytes)], "a.png", { type: "image/png" });

describe("uploadImage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("rejects other types and files over 5 MB before asking for a URL", async () => {
    const sign = vi.fn();
    const gif = new File(["x"], "a.gif", { type: "image/gif" });
    expect(imageFileProblem(gif)).toMatch(/JPEG, PNG or WebP/);
    expect(imageFileProblem(png(5 * 1024 * 1024 + 1))).toMatch(/5 MB/);
    expect(await uploadImage(gif, sign)).toEqual({ ok: false, error: imageFileProblem(gif) });
    expect(sign).not.toHaveBeenCalled();
  });

  it("puts the file to the signed URL and returns the public URL", async () => {
    const file = png();
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    const sign = vi.fn().mockResolvedValue({
      success: true,
      uploadUrl: "https://storage.example.com/put",
      publicUrl: "https://cdn.example.com/a.png",
    });

    expect(await uploadImage(file, sign)).toEqual({
      ok: true,
      url: "https://cdn.example.com/a.png",
    });
    expect(sign).toHaveBeenCalledWith({ fileName: "a.png", contentType: "image/png" });
    expect(fetchMock).toHaveBeenCalledWith("https://storage.example.com/put", {
      method: "PUT",
      headers: { "Content-Type": "image/png" },
      body: file,
    });
  });

  it("reports a refused signature or a failed PUT", async () => {
    const refused = vi.fn().mockResolvedValue({ success: false, message: "Not allowed" });
    expect(await uploadImage(png(), refused)).toEqual({ ok: false, error: "Not allowed" });

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    const sign = vi.fn().mockResolvedValue({
      success: true,
      uploadUrl: "https://storage.example.com/put",
      publicUrl: "https://cdn.example.com/a.png",
    });
    const res = await uploadImage(png(), sign);
    expect(res.ok).toBe(false);
  });
});
