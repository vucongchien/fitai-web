import { describe, expect, it } from "vitest";

import { isLocalOrigin } from "@/shared/push/use-push-registration";

describe("isLocalOrigin", () => {
  it("treats loopback and *.localhost hosts as local", () => {
    for (const host of ["localhost", "admin.localhost", "127.0.0.1", "[::1]"]) {
      expect(isLocalOrigin(host)).toBe(true);
    }
  });

  it("keeps real hosts eligible for push", () => {
    for (const host of [
      "fitai.io",
      "www.fitai.io",
      "fitai-web.vercel.app",
      "localhost.example.com",
    ]) {
      expect(isLocalOrigin(host)).toBe(false);
    }
  });
});
