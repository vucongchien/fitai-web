import { create } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";

import {
  accountIdentifier,
  confirmedPassword,
  otpCode,
  otpSession,
  registration,
} from "../../apps/mobile/src/auth/credential-model";
import { SendOTPResponseSchema } from "../../src/shared/api/gen/contracts/generic/auth/v1/message/auth_messages_pb";

describe("mobile account inputs", () => {
  it.each([
    [" User@Example.com ", "user@example.com"],
    ["0912 345 678", "+84912345678"],
    ["84912345678", "+84912345678"],
    ["+84912345678", "+84912345678"],
  ])("normalizes %s", (input, expected) => expect(accountIdentifier(input)).toBe(expected));
  it.each(["", "invalid", "x@", "0123456789", "+12025550123"])(
    "rejects unsupported identifiers: %s",
    (input) => expect(() => accountIdentifier(input)).toThrow(),
  );
  it("does not trim or weaken passwords", () => {
    expect(confirmedPassword(" safe password ", " safe password ")).toBe(" safe password ");
    expect(() => confirmedPassword("short", "short")).toThrow();
    expect(() => confirmedPassword("password1", "password2")).toThrow();
  });
  it("requires a name and emits only contract registration fields", () => {
    expect(
      registration({
        identifier: " User@Example.com ",
        fullName: " Athlete ",
        password: "password1",
        confirmation: "password1",
      }),
    ).toEqual({ identifier: "user@example.com", fullName: "Athlete", password: "password1" });
    expect(() =>
      registration({
        identifier: "user@example.com",
        fullName: " ",
        password: "password1",
        confirmation: "password1",
      }),
    ).toThrow();
  });
  it("checks expiry and six-digit OTP without dropping leading zeroes", () => {
    expect(otpCode("012345", 1001, 1000)).toBe("012345");
    expect(() => otpCode("012345", 1000, 1000)).toThrow();
    expect(() => otpCode("12e345", 1001, 1000)).toThrow();
  });
  it("requires an acknowledged OTP token and bounded expiry", () => {
    expect(
      otpSession(
        create(SendOTPResponseSchema, {
          success: true,
          otpToken: "session",
          expiresInSeconds: 180n,
        }),
        "person@example.com",
        1000,
      ),
    ).toEqual({ identifier: "person@example.com", token: "session", expiresAt: 181000 });
    for (const response of [
      { success: false },
      { success: true, expiresInSeconds: 180n },
      { success: true, otpToken: "x", expiresInSeconds: 0n },
      { success: true, otpToken: "x", expiresInSeconds: 99999999999999999n },
    ])
      expect(() =>
        otpSession(create(SendOTPResponseSchema, response), "person@example.com"),
      ).toThrow();
  });
});
