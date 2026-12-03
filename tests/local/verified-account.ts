import { execFileSync } from "node:child_process";

import type { Client } from "@connectrpc/connect";

import type { AuthService } from "../../src/shared/api/gen/contracts/generic/auth/v1/service/auth_service_pb";

export function localCode(identifier: string) {
  if (!/^mobile-(?:account|health|nutrition|social)-[a-f0-9-]+@example\.invalid$/.test(identifier))
    throw new Error("OTP inspection is restricted to disposable local integration accounts.");
  const query = `SELECT COALESCE(payload->'data'->'data'->>'code', payload->'data'->>'code') FROM auth.outbox WHERE aggregate_type = 'OTP' AND aggregate_id = '${identifier}' ORDER BY created_at DESC LIMIT 1;`;
  const code = execFileSync(
    "docker",
    [
      "exec",
      "fitai-postgres-test",
      "psql",
      "-U",
      "postgres",
      "-d",
      "fitai_mobile_local_20261202",
      "-tAc",
      query,
    ],
    { encoding: "utf8", timeout: 10000 },
  ).trim();
  if (!/^\d{6}$/.test(code))
    throw new Error("Disposable local OTP was not present in the local outbox.");
  return code;
}

export async function registerLocal(
  auth: Client<typeof AuthService>,
  identifier: string,
  password: string,
  fullName: string,
) {
  const started = await auth.sendOTP({ identifier, purpose: "register" });
  if (!started.success || !started.otpToken)
    throw new Error("Local OTP request was not confirmed.");
  const confirmed = await auth.verifyOTP({
    otpToken: started.otpToken,
    code: localCode(identifier),
  });
  if (!confirmed.valid || !confirmed.registrationProof)
    throw new Error("Local registration proof was not issued.");
  await auth.registerVerified({
    registration: { identifier, password, fullName, otpProof: confirmed.registrationProof },
  });
}
