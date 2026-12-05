import { z } from "zod";

const BRAND_REGISTRATION_ERROR_CODES = [
  "brandNameTooShort",
  "brandNameTooLong",
  "descriptionTooShort",
  "descriptionTooLong",
  "phoneInvalid",
  "phoneTooLong",
  "addressTooShort",
  "addressTooLong",
  "invalidInput",
  "notConfigured",
  "signInRequired",
  "submitRejected",
  "submitFailed",
] as const;

/** A brand registration error the UI translates under partner.register.formErrors. */
export type BrandRegistrationErrorCode = (typeof BRAND_REGISTRATION_ERROR_CODES)[number];

export function isBrandRegistrationErrorCode(value: unknown): value is BrandRegistrationErrorCode {
  return BRAND_REGISTRATION_ERROR_CODES.includes(value as BrandRegistrationErrorCode);
}

/** Shared by the form and the server action; each message is an error code. */
export const registerBrandInputSchema = z.object({
  brandName: z.string().trim().min(2, "brandNameTooShort").max(120, "brandNameTooLong"),
  description: z.string().trim().min(10, "descriptionTooShort").max(1000, "descriptionTooLong"),
  contactPhone: z.string().trim().min(8, "phoneInvalid").max(20, "phoneTooLong"),
  address: z.string().trim().min(5, "addressTooShort").max(255, "addressTooLong"),
});

export type RegisterBrandInput = z.infer<typeof registerBrandInputSchema>;

/** Why an application was refused when the page should show a state rather than an error. */
export type RegisterBrandRefusal = "pending" | "already_brand";

export type RegisterBrandResult =
  | { ok: true; message?: string }
  | {
      ok: false;
      error: string;
      errorCode?: BrandRegistrationErrorCode;
      reason?: RegisterBrandRefusal;
    };
