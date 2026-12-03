/** Image types the storage upload URLs accept (backend checks the same list). */
export const UPLOADABLE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const UPLOADABLE_IMAGE_ACCEPT = UPLOADABLE_IMAGE_TYPES.join(",");
export const MAX_UPLOAD_IMAGE_BYTES = 5 * 1024 * 1024;

/** A server action that signs one upload: profile photos, progress photos or post photos. */
export type SignImageUpload = (input: { fileName: string; contentType: string }) => Promise<{
  success: boolean;
  uploadUrl?: string;
  publicUrl?: string;
  message?: string;
}>;

/** Why this file can't be uploaded, or null when it can. */
export function imageFileProblem(file: File): string | null {
  if (!(UPLOADABLE_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return "Please choose a JPEG, PNG or WebP image.";
  }
  if (file.size > MAX_UPLOAD_IMAGE_BYTES) {
    return "Images must be 5 MB or smaller.";
  }
  return null;
}

/** PUTs one image to a signed storage URL and returns its public URL. */
export async function uploadImage(
  file: File,
  sign: SignImageUpload,
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const problem = imageFileProblem(file);
  if (problem) {
    return { ok: false, error: problem };
  }
  try {
    const signed = await sign({ fileName: file.name, contentType: file.type });
    if (!signed.success || !signed.uploadUrl || !signed.publicUrl) {
      return { ok: false, error: signed.message || "Could not start the upload." };
    }
    const put = await fetch(signed.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
    if (!put.ok) {
      return { ok: false, error: "The upload failed. Please try again." };
    }
    return { ok: true, url: signed.publicUrl };
  } catch {
    return { ok: false, error: "The upload failed. Please check your connection and try again." };
  }
}
