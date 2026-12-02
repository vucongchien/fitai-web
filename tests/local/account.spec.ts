import { execFileSync } from "node:child_process";

import { createClient, Code, ConnectError } from "@connectrpc/connect";
import { createConnectTransport } from "@connectrpc/connect-web";
import { expect, it } from "vitest";

import { AuthService } from "../../src/shared/api/gen/contracts/generic/auth/v1/service/auth_service_pb";

const origin = process.env.FITAI_LOCAL_RPC_URL ?? "http://127.0.0.1:18000";
if (origin !== "http://127.0.0.1:18000")
  throw new Error("Account integration requires the isolated loopback gateway.");
const auth = (token?: string) =>
  createClient(
    AuthService,
    createConnectTransport({
      baseUrl: origin,
      interceptors: token
        ? [
            (next) => (request) => {
              request.header.set("authorization", `Bearer ${token}`);
              return next(request);
            },
          ]
        : [],
    }),
  );

function localCode(identifier: string) {
  if (!/^mobile-account-[a-f0-9-]+@example\.invalid$/.test(identifier))
    throw new Error("OTP inspection is restricted to this test's disposable account.");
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

it("registers after OTP and persists password change/reset through the local gateway", async () => {
  const client = auth();
  const identifier = `mobile-account-${crypto.randomUUID()}@example.invalid`;
  const initialPassword = `${crypto.randomUUID()}-Initial!`;
  const nextPassword = `${crypto.randomUUID()}-Changed!`;
  const resetPassword = `${crypto.randomUUID()}-Reset!`;
  const verification = await client.sendOTP({ identifier, purpose: "register" });
  expect(verification.success && Boolean(verification.otpToken)).toBe(true);
  const verified = await client.verifyOTP({
    otpToken: verification.otpToken,
    code: localCode(identifier),
  });
  expect(verified.valid).toBe(true);
  await client.register({
    identifier,
    fullName: "Disposable mobile account",
    password: initialPassword,
  });
  const login = await client.login({ identifier, password: initialPassword });
  expect(Boolean(login.accessToken && login.refreshToken && login.userId)).toBe(true);
  expect(
    (
      await auth(login.accessToken).changePassword({
        oldPassword: initialPassword,
        newPassword: nextPassword,
        confirmPassword: nextPassword,
      })
    ).success,
  ).toBe(true);
  await expect(client.login({ identifier, password: initialPassword })).rejects.toSatisfy(
    (error: unknown) => ConnectError.from(error).code === Code.Unauthenticated,
  );
  expect((await client.login({ identifier, password: nextPassword })).userId).toBe(login.userId);
  const recovery = await client.sendOTP({ identifier, purpose: "reset_password" });
  const code = localCode(identifier);
  await expect(
    client.verifyOTP({
      otpToken: recovery.otpToken,
      code: code === "000000" ? "111111" : "000000",
    }),
  ).rejects.toBeDefined();
  const proof = await client.verifyOTP({ otpToken: recovery.otpToken, code });
  expect(proof.valid && Boolean(proof.resetToken)).toBe(true);
  await expect(client.verifyOTP({ otpToken: recovery.otpToken, code })).rejects.toBeDefined();
  expect(
    (
      await client.resetPassword({
        resetToken: proof.resetToken,
        newPassword: resetPassword,
        confirmPassword: resetPassword,
      })
    ).success,
  ).toBe(true);
  expect((await client.login({ identifier, password: resetPassword })).userId).toBe(login.userId);
  await expect(
    client.resetPassword({
      resetToken: proof.resetToken,
      newPassword: nextPassword,
      confirmPassword: nextPassword,
    }),
  ).rejects.toBeDefined();
  expect((await client.login({ identifier, password: resetPassword })).userId).toBe(login.userId);
});
