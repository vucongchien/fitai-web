import { createClient, Code, ConnectError } from "@connectrpc/connect";
import { createConnectTransport } from "@connectrpc/connect-web";
import { expect, it } from "vitest";

import { AuthService } from "../../src/shared/api/gen/contracts/generic/auth/v1/service/auth_service_pb";
import { localCode } from "./verified-account";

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

it("registers after OTP and persists password change/reset through the local gateway", async () => {
  const client = auth();
  const identifier = `mobile-account-${crypto.randomUUID()}@example.invalid`;
  const initialPassword = `${crypto.randomUUID()}-Initial!`;
  const nextPassword = `${crypto.randomUUID()}-Changed!`;
  const resetPassword = `${crypto.randomUUID()}-Reset!`;
  const verification = await client.sendOTP({ identifier, purpose: "register" });
  expect(verification.success && Boolean(verification.otpToken)).toBe(true);
  const codeToVerify = localCode(identifier);
  const verifyRequest = { otpToken: verification.otpToken, code: codeToVerify };
  const verificationAttempts = await Promise.allSettled([
    client.verifyOTP(verifyRequest),
    client.verifyOTP(verifyRequest),
  ]);
  const successfulVerifications = verificationAttempts.flatMap((result) =>
    result.status === "fulfilled" ? [result.value] : [],
  );
  expect(successfulVerifications).toHaveLength(1);
  const [verified] = successfulVerifications;
  expect(verified.valid).toBe(true);
  expect(verified.registrationProof).toBeTruthy();
  expect(verified.registrationProof).not.toBe(verification.otpToken);
  const registration = {
    identifier,
    fullName: "Disposable mobile account",
    password: initialPassword,
  };
  await expect(client.register(registration)).rejects.toBeDefined();
  await expect(
    client.registerVerified({
      registration: { ...registration, otpProof: verification.otpToken },
    }),
  ).rejects.toBeDefined();
  const registrationRequest = {
    registration: { ...registration, otpProof: verified.registrationProof },
  };
  const registrationAttempts = await Promise.allSettled([
    client.registerVerified(registrationRequest),
    client.registerVerified(registrationRequest),
  ]);
  expect(registrationAttempts.filter((result) => result.status === "fulfilled")).toHaveLength(1);
  await expect(
    client.registerVerified({
      registration: { ...registration, otpProof: verified.registrationProof },
    }),
  ).rejects.toBeDefined();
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
