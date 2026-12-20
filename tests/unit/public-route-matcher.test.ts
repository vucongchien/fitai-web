import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { expect, it } from "vitest";

it("skips the static robots file but keeps similar and private routes behind the proxy", async () => {
  const { config } = await import("@/proxy");
  const matches = (url: string) => unstable_doesMiddlewareMatch({ config, url });
  expect(matches("/robots.txt")).toBe(false);
  expect(matches("/robotsXtxt")).toBe(true);
  expect(matches("/robots.txt/extra")).toBe(true);
  expect(matches("/home")).toBe(true);
  expect(matches("/challenge/solo/result")).toBe(true);
});
