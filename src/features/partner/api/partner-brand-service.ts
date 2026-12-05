"use server";

import { create } from "@bufbuild/protobuf";
import { Code, ConnectError, createClient } from "@connectrpc/connect";

import {
  isBrandRegistrationErrorCode,
  registerBrandInputSchema,
  type RegisterBrandInput,
  type RegisterBrandResult,
} from "@/features/partner/model/brand-registration";
import { RegisterBrandRequestSchema } from "@/shared/api/gen/contracts/generic/auth/v1/message/auth_messages_pb";
import { AuthService } from "@/shared/api/gen/contracts/generic/auth/v1/service/auth_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAuthenticatedSession } from "@/shared/auth/session";

export async function registerBrandAction(
  rawInput: RegisterBrandInput,
): Promise<RegisterBrandResult> {
  const parsed = registerBrandInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    const issue = parsed.error.issues[0]?.message;
    return {
      ok: false,
      error: "Invalid brand registration input",
      errorCode: isBrandRegistrationErrorCode(issue) ? issue : "invalidInput",
    };
  }

  if (!process.env.FITAI_RPC_URL) {
    return {
      ok: false,
      error: "Server RPC endpoint is not configured (FITAI_RPC_URL).",
      errorCode: "notConfigured",
    };
  }

  const { accessToken } = await getAuthenticatedSession();
  if (!accessToken) {
    return {
      ok: false,
      error: "Please sign in before submitting a Brand Partner application.",
      errorCode: "signInRequired",
    };
  }

  try {
    const client = createClient(AuthService, createServerTransport(accessToken));
    const request = create(RegisterBrandRequestSchema, {
      brandName: parsed.data.brandName,
      description: parsed.data.description,
      contactPhone: parsed.data.contactPhone,
      address: parsed.data.address,
    });

    const response = await client.registerBrand(request);
    if (!response.success) {
      return response.message
        ? { ok: false, error: response.message }
        : {
            ok: false,
            error: "Unable to submit Brand Partner application.",
            errorCode: "submitRejected",
          };
    }

    return response.message ? { ok: true, message: response.message } : { ok: true };
  } catch (error) {
    const connectError = ConnectError.from(error);
    if (connectError.code === Code.AlreadyExists) {
      return { ok: false, reason: "pending", error: connectError.rawMessage };
    }
    if (connectError.code === Code.FailedPrecondition) {
      return { ok: false, reason: "already_brand", error: connectError.rawMessage };
    }
    console.warn("[registerBrandAction] RPC failed:", connectError.message);
    return connectError.rawMessage
      ? { ok: false, error: connectError.rawMessage }
      : {
          ok: false,
          error: "Failed to submit application. Please try again.",
          errorCode: "submitFailed",
        };
  }
}
