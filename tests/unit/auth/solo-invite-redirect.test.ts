import { describe, expect, it } from "vitest";

import { isPublicSoloInvitePath, safeInternalRedirect } from "@/shared/auth/solo-invite-redirect";

describe("Solo Invite auth destination", () => {
  it("allows the generated share image route without exposing the private lobby", () => {
    expect(isPublicSoloInvitePath("/challenge/invite/K7Q2M9XA/opengraph-image-55ix1y")).toBe(true);
    expect(isPublicSoloInvitePath("/challenge/invite")).toBe(false);
    expect(isPublicSoloInvitePath("/challenge/invite/K7Q2M9XA/watch")).toBe(false);
  });
  it("returns the canonical invite path", () => {
    expect(safeInternalRedirect("/challenge/invite/k7q2m9xa")).toBe("/challenge/invite/K7Q2M9XA");
  });

  it.each([
    "//elsewhere.example/challenge/invite/K7Q2M9XA",
    "https://elsewhere.example/challenge/invite/K7Q2M9XA",
    "/challenge/invite/K7Q2M9XA/extra",
    "/challenge/invite/%2fK7Q2M9XA",
    "/challenge/invite/K7Q2M9XA?redirect=/login",
    "/challenge/invite/K7Q2M9XA#other",
    "/challenge/invite/K7Q2M9X0",
    "/challenge/invite",
    ["/challenge/invite/K7Q2M9XA"],
  ])("rejects paths outside the single invite segment: %s", (input) => {
    expect(safeInternalRedirect(input)).toBeUndefined();
  });
});
