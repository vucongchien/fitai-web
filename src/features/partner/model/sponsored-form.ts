import { z } from "zod";

/** What the partner types in the sponsored post form. */
export interface SponsoredFormValues {
  title: string;
  coverImageUrl: string;
  ctaLabel: string;
  ctaUrl: string;
  description: string;
  promoCode: string;
  /** yyyy-mm-dd from a date input; empty runs until ended */
  endsOn: string;
}

/** What the server actions send; endsAt is an ISO instant. */
export interface SponsoredPostInput {
  title: string;
  coverImageUrl: string;
  ctaLabel: string;
  ctaUrl: string;
  description: string;
  promoCode: string;
  endsAt?: string;
}

export const MAX_COVER_BYTES = 5 * 1024 * 1024;
const COVER_TYPES = ["image/jpeg", "image/png", "image/webp"];

export const emptySponsoredForm: SponsoredFormValues = {
  title: "",
  coverImageUrl: "",
  ctaLabel: "",
  ctaUrl: "",
  description: "",
  promoCode: "",
  endsOn: "",
};

function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.host !== "";
  } catch {
    return false;
  }
}

const httpsUrl = (message: string) => z.string().trim().refine(isHttpsUrl, message);

const schema = z.object({
  title: z.string().trim().min(1, "Add a title").max(80, "Title is at most 80 characters"),
  coverImageUrl: httpsUrl("Cover image must be an https link"),
  ctaLabel: z
    .string()
    .trim()
    .min(1, "Add a button label")
    .max(24, "Button label is at most 24 characters"),
  ctaUrl: httpsUrl("Button link must be an https link"),
  description: z.string().trim().max(500, "Description is at most 500 characters"),
  promoCode: z
    .string()
    .trim()
    .max(32, "Promo code is at most 32 characters")
    .regex(/^[A-Za-z0-9_-]*$/, "Promo code uses letters, digits, - or _"),
  endsOn: z.string(),
});

export type SponsoredFieldErrors = Partial<Record<keyof SponsoredFormValues, string>>;

export type SponsoredFormResult =
  | { ok: true; input: SponsoredPostInput }
  | { ok: false; error: string; fieldErrors: SponsoredFieldErrors };

/** Validates the form; the end date runs to the end of that local day. */
export function parseSponsoredForm(values: SponsoredFormValues): SponsoredFormResult {
  const parsed = schema.safeParse(values);
  if (!parsed.success) {
    const fieldErrors: SponsoredFieldErrors = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof SponsoredFormValues;
      fieldErrors[key] ??= issue.message;
    }
    const error = parsed.error.issues[0]?.message ?? "Check the form";
    return { ok: false, error, fieldErrors };
  }
  const { endsOn, ...rest } = parsed.data;
  if (!endsOn) {
    return { ok: true, input: rest };
  }
  const endsAt = new Date(`${endsOn}T23:59:59`);
  if (Number.isNaN(endsAt.getTime()) || endsAt.getTime() <= Date.now()) {
    const error = "End date must be in the future";
    return { ok: false, error, fieldErrors: { endsOn: error } };
  }
  return { ok: true, input: { ...rest, endsAt: endsAt.toISOString() } };
}

/** null when the file can be uploaded as a cover, else why not. */
export function checkCoverFile(file: { size: number; type: string }): string | null {
  if (!COVER_TYPES.includes(file.type)) {
    return "Cover must be a JPEG, PNG or WebP image";
  }
  if (file.size > MAX_COVER_BYTES) {
    return "Cover must be 5 MB or smaller";
  }
  return null;
}
