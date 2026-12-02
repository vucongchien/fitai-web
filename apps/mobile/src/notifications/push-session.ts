import { Code, ConnectError, type Client } from "@connectrpc/connect";
import type { NotificationService } from "@fitai/contracts/contracts/generic/notification/v1/service/notification_service_pb";

type PushApi = Pick<
  Client<typeof NotificationService>,
  "registerDeviceToken" | "unregisterDeviceToken"
>;
export type PushRegistration = { userId: string; token: string; pendingRevoke?: boolean };
export interface PushTokenStore {
  read(): Promise<PushRegistration | undefined>;
  write(value: PushRegistration): Promise<void>;
  remove(): Promise<void>;
}
export interface PushDevice {
  getToken(ask: boolean): Promise<string | undefined>;
  unregister(): Promise<void>;
  clearDisplayed(): Promise<void>;
}
export class PushSession {
  private work: Promise<unknown> = Promise.resolve();
  private identity?: AbortSignal;
  private paused = false;
  private ended?: AbortSignal;
  constructor(
    private readonly device: PushDevice,
    private readonly store: PushTokenStore,
  ) {}
  activate(signal: AbortSignal) {
    if (signal !== this.identity) {
      this.identity = signal;
      this.paused = false;
      this.ended = undefined;
    }
  }
  private current(signal: AbortSignal) {
    if (signal.aborted || signal !== this.identity || this.paused)
      throw new ConnectError("Push session changed", Code.Canceled);
  }
  private serial<T>(action: () => Promise<T>) {
    const result = this.work.catch(() => undefined).then(action);
    this.work = result;
    return result;
  }
  enable(userId: string, api: PushApi, signal: AbortSignal, ask = false, rotatedToken?: string) {
    if (ask && this.ended !== signal && this.identity === signal && !signal.aborted)
      this.paused = false;
    return this.serial(async () => {
      this.current(signal);
      const previous = await this.store.read();
      this.current(signal);
      const replaceToken = !!previous && (previous.userId !== userId || previous.pendingRevoke);
      if (replaceToken) {
        await this.device.unregister();
        await this.store.remove();
        this.current(signal);
      }
      const token = (!replaceToken && rotatedToken) || (await this.device.getToken(ask));
      this.current(signal);
      if (!token) return false;
      await this.store.write({ userId, token });
      this.current(signal);
      const probe = await api.unregisterDeviceToken({ deviceToken: token }, { signal });
      if (!probe.success)
        throw new ConnectError("Device removal could not be confirmed", Code.Unknown);
      this.current(signal);
      const response = await api.registerDeviceToken(
        { deviceToken: token, deviceType: "ANDROID" },
        { signal },
      );
      this.current(signal);
      if (!response.success)
        throw new ConnectError("Push registration could not be confirmed", Code.Unknown);
      if (previous?.userId === userId && previous.token !== token)
        await api.unregisterDeviceToken({ deviceToken: previous.token }, { signal });
      return true;
    });
  }
  disable(userId: string, api: PushApi, signal: AbortSignal, endSession = false) {
    if (signal.aborted || (this.identity && this.identity !== signal))
      return Promise.reject(new ConnectError("Push session changed", Code.Canceled));
    this.paused = true;
    if (endSession) this.ended = signal;
    return this.serial(async () => {
      const record = await this.store.read();
      if (!record) return;
      if (record.userId !== userId) {
        await this.device.unregister();
        await this.device.clearDisplayed();
        await this.store.remove();
        return;
      }
      const [remote, native] = await Promise.allSettled([
        api.unregisterDeviceToken({ deviceToken: record.token }, { signal }).then((response) => {
          if (!response.success)
            throw new ConnectError("Device removal could not be confirmed", Code.Unknown);
        }),
        this.device.unregister(),
      ]);
      await this.device.clearDisplayed();
      if (native.status === "fulfilled") {
        await this.store.remove();
        return;
      }
      if (remote.status === "fulfilled") {
        await this.store.write({ ...record, pendingRevoke: true });
        return;
      }
      throw new ConnectError(
        "Push could not be disabled on this device. Reconnect and retry signing out.",
        Code.Unavailable,
      );
    });
  }
  clearUser(userId: string) {
    this.paused = true;
    return this.serial(async () => {
      const record = await this.store.read();
      if (!record || record.userId !== userId) return;
      await this.device.unregister();
      await this.device.clearDisplayed();
      await this.store.remove();
    });
  }
}
