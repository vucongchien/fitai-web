// @vitest-environment node
import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { expect, it, vi } from "vitest";

import {
  PushSession,
  type PushRegistration,
} from "../../apps/mobile/src/notifications/push-session";
import {
  RegisterDeviceTokenResponseSchema,
  UnregisterDeviceTokenResponseSchema,
} from "../../src/shared/api/gen/contracts/generic/notification/v1/message/notification_messages_pb";

function setup() {
  const state: { record?: PushRegistration } = {};
  const device = {
    getToken: vi.fn(async () => "installation"),
    unregister: vi.fn(async () => {}),
    clearDisplayed: vi.fn(async () => {}),
  };
  const api = {
    registerDeviceToken: vi.fn(async () =>
      create(RegisterDeviceTokenResponseSchema, { success: true }),
    ),
    unregisterDeviceToken: vi.fn(async () =>
      create(UnregisterDeviceTokenResponseSchema, { success: true }),
    ),
  };
  const store = {
    read: async () => state.record,
    write: async (value: PushRegistration) => {
      state.record = value;
    },
    remove: async () => {
      state.record = undefined;
    },
  };
  const session = new PushSession(device, store);
  const account = new AbortController();
  session.activate(account.signal);
  return { state, device, api, session, account };
}
it("persists ownership before registration and requires the unregister RPC first", async () => {
  const { state, api, session, account } = setup();
  api.registerDeviceToken.mockImplementationOnce(async () => {
    expect(state.record).toEqual({ userId: "a", token: "installation" });
    return create(RegisterDeviceTokenResponseSchema, { success: true });
  });
  expect(await session.enable("a", api, account.signal, true)).toBe(true);
  expect(api.unregisterDeviceToken).toHaveBeenCalledBefore(api.registerDeviceToken);
  await session.disable("a", api, account.signal, true);
  expect(state.record).toBeUndefined();
  await expect(session.enable("a", api, account.signal, true)).rejects.toMatchObject({
    code: Code.Canceled,
  });
});
it("does not register on old servers and still invalidates the native token on logout", async () => {
  const { state, device, api, session, account } = setup();
  api.unregisterDeviceToken.mockRejectedValue(new ConnectError("old server", Code.Unimplemented));
  await expect(session.enable("a", api, account.signal, true)).rejects.toMatchObject({
    code: Code.Unimplemented,
  });
  expect(api.registerDeviceToken).not.toHaveBeenCalled();
  await session.disable("a", api, account.signal, true);
  expect(device.unregister).toHaveBeenCalledOnce();
  expect(state.record).toBeUndefined();
});
it("retains a cleanup marker if only server deactivation succeeds", async () => {
  const { state, device, api, session, account } = setup();
  await session.enable("a", api, account.signal, true);
  device.unregister.mockRejectedValueOnce(new Error("offline SDK"));
  await session.disable("a", api, account.signal, true);
  expect(state.record?.pendingRevoke).toBe(true);
  const next = new AbortController();
  session.activate(next.signal);
  await session.enable("b", api, next.signal, true);
  expect(device.unregister).toHaveBeenCalledTimes(2);
  expect(state.record?.userId).toBe("b");
});
it("rejects late SDK results after account cancellation", async () => {
  const { state, device, api, session, account } = setup();
  const pending = Promise.withResolvers<string>();
  device.getToken.mockReturnValueOnce(pending.promise);
  const enabling = session.enable("a", api, account.signal, true);
  await vi.waitFor(() => expect(device.getToken).toHaveBeenCalledOnce());
  account.abort();
  pending.resolve("late-token");
  await expect(enabling).rejects.toMatchObject({ code: Code.Canceled });
  expect(state.record).toBeUndefined();
  expect(api.registerDeviceToken).not.toHaveBeenCalled();
});
it("allows an explicit re-enable after preferences were disabled", async () => {
  const { api, session, account } = setup();
  await session.enable("a", api, account.signal, true);
  await session.disable("a", api, account.signal);
  expect(await session.enable("a", api, account.signal, true)).toBe(true);
});
it("never asks the SDK for another token inside a rotation callback", async () => {
  const { state, api, device, session, account } = setup();
  await session.enable("a", api, account.signal, false, "rotated");
  expect(device.getToken).not.toHaveBeenCalled();
  expect(state.record?.token).toBe("rotated");
});

it("clears native delivery during automatic account cleanup and ignores stale account logout", async () => {
  const { state, api, device, session, account } = setup();
  await session.enable("a", api, account.signal, true);
  await session.clearUser("a");
  expect(state.record).toBeUndefined();
  expect(device.unregister).toHaveBeenCalledOnce();
  const next = new AbortController();
  session.activate(next.signal);
  await session.enable("b", api, next.signal, true);
  account.abort();
  await expect(session.disable("a", api, account.signal, true)).rejects.toMatchObject({
    code: Code.Canceled,
  });
  expect(state.record?.userId).toBe("b");
});
