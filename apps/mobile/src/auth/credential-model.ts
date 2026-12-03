import { Code, ConnectError } from "@connectrpc/connect";
import type {
  RegisterRequest,
  SendOTPResponse,
} from "@fitai/contracts/contracts/generic/auth/v1/message/auth_messages_pb";

export function accountIdentifier(input: string) {
  const value = input.trim();
  if (value.includes("@")) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
      throw new Error("Enter a valid email or Vietnamese phone number.");
    return value.toLowerCase();
  }
  const phone = value.replace(/[\s().-]/g, "").replace(/^84(?=\d{9}$)/, "+84");
  if (/^0[35789]\d{8}$/.test(phone)) return `+84${phone.slice(1)}`;
  if (/^\+84[35789]\d{8}$/.test(phone)) return phone;
  throw new Error("Enter a valid email or Vietnamese phone number.");
}

export function confirmedPassword(password: string, confirmation: string) {
  if (password.length < 8) throw new Error("Use at least 8 characters for your password.");
  if (password !== confirmation) throw new Error("Passwords do not match.");
  return password;
}

export function registration(input: {
  identifier: string;
  fullName: string;
  password: string;
  confirmation: string;
}): Pick<RegisterRequest, "identifier" | "fullName" | "password"> {
  if (!input.fullName.trim()) throw new Error("Enter your full name.");
  return {
    identifier: accountIdentifier(input.identifier),
    fullName: input.fullName.trim(),
    password: confirmedPassword(input.password, input.confirmation),
  };
}

export function otpSession(response: SendOTPResponse, identifier: string, now = Date.now()) {
  if (
    !response.success ||
    !response.otpToken ||
    response.expiresInSeconds <= 0n ||
    response.expiresInSeconds > 86_400n
  )
    throw new ConnectError("The verification request could not be confirmed.", Code.Unknown);
  return {
    identifier,
    token: response.otpToken,
    expiresAt: now + Number(response.expiresInSeconds) * 1000,
  };
}

export function otpCode(value: string, expiresAt: number, now = Date.now()) {
  if (now >= expiresAt) throw new Error("This code has expired. Request a new code.");
  if (!/^\d{6}$/.test(value)) throw new Error("Enter the six-digit verification code.");
  return value;
}
