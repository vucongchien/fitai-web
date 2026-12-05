import { create } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";

import { mergeAvatarAppearances } from "@/features/gamification/model/use-avatar-appearances";
import { AvatarAppearanceSchema } from "@/shared/api/gen/contracts/supporting/gamification/v1/message/gamification_messages_pb";

describe("avatar appearance polling", () => {
  it("keeps a removal when an old equipped response arrives later", () => {
    const previous = new Map([
      ["author", create(AvatarAppearanceSchema, { userId: "author", revision: 3n, frameKey: "" })],
      [
        "viewer",
        create(AvatarAppearanceSchema, { userId: "viewer", revision: 1n, frameKey: "relay" }),
      ],
    ]);
    const result = mergeAvatarAppearances(previous, [
      create(AvatarAppearanceSchema, { userId: "author", revision: 2n, frameKey: "relay" }),
    ]);
    expect(result.get("author")?.frameKey).toBe("");
    expect(result.get("viewer")?.frameKey).toBe("relay");
  });

  it("accepts a newer version for the remote author", () => {
    const result = mergeAvatarAppearances(new Map(), [
      create(AvatarAppearanceSchema, { userId: "AUTHOR", revision: 4n, frameKey: "relay" }),
    ]);
    expect(result.get("author")?.frameKey).toBe("relay");
  });

  it("keeps the same map reference when a poll returns no newer revisions", () => {
    const previous = new Map([
      ["author", create(AvatarAppearanceSchema, { userId: "author", revision: 3n, frameKey: "" })],
    ]);
    const result = mergeAvatarAppearances(previous, [
      create(AvatarAppearanceSchema, { userId: "author", revision: 3n, frameKey: "" }),
    ]);
    expect(result).toBe(previous);
  });
});
