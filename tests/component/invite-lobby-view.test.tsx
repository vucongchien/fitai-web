import { create } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError } from "@connectrpc/connect";
import { fireEvent, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { createPostAction } from "@/features/social/server/social-actions";
import {
  createSoloInvite,
  leaveMatchClient,
  watchSoloInvite,
} from "@/features/solo-match/api/solo-match-client";
import { InviteLobbyView } from "@/features/solo-match/ui/invite-lobby-view";
import {
  CreateInviteResponseSchema,
  WatchInviteResponseSchema,
} from "@/shared/api/gen/contracts/core/solo_match/v1/message/invite_message_pb";

import { renderWithIntl } from "../support/intl";
import { chooseOption } from "../support/select-field";

vi.mock("@/features/social/server/social-actions", () => ({ createPostAction: vi.fn() }));
vi.mock("@/features/solo-match/api/solo-match-client", () => ({
  cancelSoloInvite: vi.fn(),
  createSoloInvite: vi.fn(),
  fetchMatchByIdClient: vi.fn(),
  leaveMatchClient: vi.fn(),
  watchSoloInvite: vi.fn(),
}));
vi.mock("@/features/solo-match/model/use-duel-camera-gate", () => ({
  useDuelCameraGate: () => ({ cameraError: "", ensureReady: async () => true, pending: false }),
}));

afterEach(() => {
  localStorage.clear();
  vi.resetAllMocks();
});

async function createWithOpenLink(recipient: string) {
  vi.mocked(createSoloInvite).mockRejectedValue(new ConnectError("open", Code.AlreadyExists));
  renderWithIntl(
    <InviteLobbyView following={[{ fullName: "Minjun", userId: "friend-1" }]} userId="me" />,
  );
  chooseOption("Send in FITAI (optional)", recipient ? "Minjun" : "Choose a friend");
  fireEvent.click(screen.getByRole("button", { name: "Create invite link" }));
  return screen.findByRole("status");
}

it("asks to replace an open link when creating a public link", async () => {
  expect(await createWithOpenLink("")).toHaveTextContent(
    "Confirm the replacement to create a new link.",
  );
});

it("asks to replace an open link for another friend", async () => {
  expect(await createWithOpenLink("friend-1")).toHaveTextContent(
    "Confirm the replacement to send a link to the selected recipient.",
  );
});

it("publishes a confirmed invitation with the selected Community audience", async () => {
  vi.mocked(watchSoloInvite).mockImplementation(async function* (_code, signal) {
    if (signal.aborted) return;
    await new Promise<void>((resolve) =>
      signal.addEventListener("abort", () => resolve(), { once: true }),
    );
  });
  vi.mocked(createSoloInvite).mockResolvedValue(
    create(CreateInviteResponseSchema, {
      code: "ABCDEFGH",
      expiresAt: timestampFromDate(new Date(Date.now() + 60_000)),
      serverTime: timestampFromDate(new Date()),
    }),
  );
  vi.mocked(createPostAction).mockResolvedValueOnce({
    success: true,
    item: {
      id: "invite-post",
      userId: "me",
      authorName: "Host",
      authorAvatarUrl: "",
      itemType: "POST",
      caption: "Squats tonight?\n\n/challenge/invite/ABCDEFGH",
      mediaUrls: [],
      reactionCount: 0,
      commentCount: 0,
      userReaction: "",
      createdAt: new Date().toISOString(),
    },
  });
  renderWithIntl(<InviteLobbyView following={[]} userId="me" />);
  fireEvent.click(screen.getByRole("button", { name: "Create invite link" }));
  fireEvent.click(await screen.findByRole("button", { name: "Share to Community" }));
  expect(createPostAction).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Message"), { target: { value: "Squats tonight?" } });
  chooseOption("Audience", "Followers only");
  fireEvent.click(screen.getByRole("button", { name: "Post invitation" }));

  expect(await screen.findByRole("link", { name: "View post" })).toHaveAttribute(
    "href",
    "/community/posts/invite-post",
  );
  expect(createPostAction).toHaveBeenCalledWith({
    caption: "Squats tonight?\n\n/challenge/invite/ABCDEFGH",
    visibility: "FOLLOWERS_ONLY",
  });
});

async function openMatchedInvite() {
  localStorage.setItem("fitai:solo-invite:v1:me", "ABCDEFGH");
  vi.mocked(watchSoloInvite).mockImplementation(async function* () {
    yield create(WatchInviteResponseSchema, {
      event: {
        case: "matched",
        value: {
          matchId: "match-1",
          readyDeadline: timestampFromDate(new Date(Date.now() + 170_000)),
          status: "PENDING_READY",
        },
      },
    });
  });
  renderWithIntl(<InviteLobbyView following={[]} userId="me" />);
  fireEvent.click(await screen.findByRole("button", { name: "Leave match" }));
  expect(leaveMatchClient).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Yes, leave" }));
}

it("returns to link creation after the host leaves the matched duel", async () => {
  await openMatchedInvite();

  expect(await screen.findByRole("button", { name: "Create invite link" })).toBeInTheDocument();
  expect(leaveMatchClient).toHaveBeenCalledWith("match-1");
  expect(screen.queryByTestId("enter-arena-link")).toBeNull();
});

it("keeps the matched duel open when leaving fails", async () => {
  vi.mocked(leaveMatchClient).mockRejectedValue(new ConnectError("down", Code.Unavailable));
  await openMatchedInvite();

  expect(await screen.findByRole("alert")).toHaveTextContent("Could not leave the match");
  expect(screen.getByTestId("enter-arena-link")).toBeInTheDocument();
});
