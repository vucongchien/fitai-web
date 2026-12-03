import { Code, ConnectError } from "@connectrpc/connect";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { createSoloInvite } from "@/features/solo-match/api/solo-match-client";
import { InviteLobbyView } from "@/features/solo-match/ui/invite-lobby-view";

vi.mock("@/features/solo-match/api/solo-match-client", () => ({
  cancelSoloInvite: vi.fn(),
  createSoloInvite: vi.fn(),
  watchSoloInvite: vi.fn(),
}));
vi.mock("@/features/solo-match/model/use-duel-camera-gate", () => ({
  useDuelCameraGate: () => ({ cameraError: "", ensureReady: async () => true, pending: false }),
}));

afterEach(() => {
  vi.resetAllMocks();
});

async function createWithOpenLink(recipient: string) {
  vi.mocked(createSoloInvite).mockRejectedValue(new ConnectError("open", Code.AlreadyExists));
  render(<InviteLobbyView following={[{ fullName: "Minjun", userId: "friend-1" }]} userId="me" />);
  fireEvent.change(screen.getByRole("combobox"), { target: { value: recipient } });
  fireEvent.click(screen.getByRole("button", { name: /Create invitation/ }));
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
