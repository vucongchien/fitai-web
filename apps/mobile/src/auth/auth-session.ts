import { Code, ConnectError, type Client } from "@connectrpc/connect";
import type { LoginResponse } from "@fitai/contracts/contracts/generic/auth/v1/message/auth_messages_pb";
import type { AuthService } from "@fitai/contracts/contracts/generic/auth/v1/service/auth_service_pb";

export interface TokenStore {
  read(): Promise<string | null>;
  write(token: string): Promise<void>;
  remove(): Promise<void>;
}

type AuthApi = Pick<Client<typeof AuthService>, "login" | "refreshToken" | "logout">;
type Tokens = Pick<LoginResponse, "accessToken" | "refreshToken">;
const rotatedTokenWriteAttempts = 3;
export type AuthSnapshot = {
  status: "loading" | "signed-out" | "signed-in" | "error";
  generation: number;
  userId?: string;
  error?: string;
  retryAction?: "restore" | "logout";
};

function sessionClaims(token: string) {
  try {
    const part = token.split(".")[1];
    if (!part) throw new Error("Missing claims");
    const base64 = part.replaceAll("-", "+").replaceAll("_", "/");
    const decoded = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
    const claims: unknown = JSON.parse(
      new TextDecoder().decode(Uint8Array.from(decoded, (character) => character.charCodeAt(0))),
    );
    if (
      typeof claims !== "object" ||
      claims === null ||
      !("sub" in claims) ||
      typeof claims.sub !== "string" ||
      !claims.sub ||
      !("exp" in claims) ||
      typeof claims.exp !== "number" ||
      !Number.isFinite(claims.exp) ||
      !("iat" in claims) ||
      typeof claims.iat !== "number" ||
      !Number.isFinite(claims.iat) ||
      claims.exp <= claims.iat
    )
      throw new Error("Invalid claims");
    // Expiry/cache hints only; signature and authorization remain server-side.
    return { userId: claims.sub, lifetimeMs: (claims.exp - claims.iat) * 1000 };
  } catch (cause) {
    throw new ConnectError(
      "Invalid session returned by server",
      Code.Unauthenticated,
      undefined,
      undefined,
      cause,
    );
  }
}

export class AuthSession {
  private snapshot: AuthSnapshot = { status: "loading", generation: 0 };
  private readonly listeners = new Set<() => void>();
  private controller = new AbortController();
  private accessToken?: string;
  private refreshToken?: string;
  private expiresAt = 0;
  private readonly cleanupUsers = new Set<string>();
  private storageWork: Promise<void> = Promise.resolve();
  private refreshing?: { generation: number; promise: Promise<string> };
  private restoring?: { generation: number; promise: Promise<void> };
  private revoking?: { generation: number; promise: Promise<void> };

  constructor(
    private readonly options: {
      api: AuthApi;
      store: TokenStore;
      onSessionChange: () => void;
      clearLocalData?: (userId: string) => Promise<void>;
      now?: () => number;
    },
  ) {}

  getSnapshot = () => this.snapshot;
  getSignal = () => this.controller.signal;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private publish(value: Omit<AuthSnapshot, "generation">) {
    this.snapshot = { ...value, generation: this.snapshot.generation };
    for (const listener of this.listeners) listener();
  }

  private advance() {
    this.controller.abort();
    this.controller = new AbortController();
    this.accessToken = undefined;
    this.refreshToken = undefined;
    this.expiresAt = 0;
    this.refreshing = undefined;
    this.restoring = undefined;
    this.snapshot = { status: "loading", generation: this.snapshot.generation + 1 };
    this.options.onSessionChange();
    return this.snapshot.generation;
  }

  private assertCurrent(generation: number) {
    if (generation !== this.snapshot.generation)
      throw new ConnectError("Session changed", Code.Canceled);
  }

  private now() {
    return this.options.now?.() ?? performance.now();
  }

  requireFreshToken = () => {
    this.expiresAt = 0;
  };

  adoptTokens = async (tokens: Tokens): Promise<void> => {
    if (this.snapshot.status !== "signed-in") return;
    await this.accept(this.snapshot.generation, tokens, true);
  };

  private persist(generation: number, operation: () => Promise<void>) {
    const pending = this.storageWork
      .catch(() => undefined)
      .then(async () => {
        this.assertCurrent(generation);
        await operation();
        this.assertCurrent(generation);
      });
    this.storageWork = pending;
    return pending;
  }

  private async accept(generation: number, tokens: Tokens, rotated = false) {
    this.assertCurrent(generation);
    const claims = sessionClaims(tokens.accessToken);
    if (!tokens.refreshToken || (this.snapshot.userId && claims.userId !== this.snapshot.userId)) {
      throw new ConnectError("Invalid session returned by server", Code.Unauthenticated);
    }
    if (!rotated)
      await this.persist(generation, () => this.options.store.write(tokens.refreshToken));
    this.assertCurrent(generation);
    this.accessToken = tokens.accessToken;
    this.refreshToken = tokens.refreshToken;
    this.expiresAt = this.now() + claims.lifetimeMs;
    this.publish({ status: "signed-in", userId: claims.userId });
    if (rotated) {
      for (let attempt = 0; attempt < rotatedTokenWriteAttempts; attempt += 1) {
        try {
          await this.persist(generation, () => this.options.store.write(tokens.refreshToken));
          break;
        } catch {
          this.assertCurrent(generation);
        }
      }
    }
    return tokens.accessToken;
  }

  getAccessToken = async (): Promise<string | undefined> => {
    if (this.accessToken && this.expiresAt > this.now() + 30_000) return this.accessToken;
    if (!this.refreshToken) return undefined;
    const generation = this.snapshot.generation;
    if (this.refreshing?.generation === generation) return this.refreshing.promise;
    const token = this.refreshToken;
    const promise = (async () => {
      try {
        const result = await this.options.api.refreshToken(
          { refreshToken: token },
          { signal: this.controller.signal },
        );
        return await this.accept(generation, result, true);
      } catch (error) {
        this.assertCurrent(generation);
        if (ConnectError.from(error).code === Code.Unauthenticated) {
          if (this.snapshot.userId) this.cleanupUsers.add(this.snapshot.userId);
          const next = this.advance();
          this.publish({ status: "loading" });
          await this.removeSavedSession(next);
        }
        throw error;
      }
    })();
    this.refreshing = { generation, promise };
    try {
      return await promise;
    } finally {
      if (this.refreshing?.promise === promise) this.refreshing = undefined;
    }
  };

  restore = (): Promise<void> => {
    if (this.restoring?.generation === this.snapshot.generation) return this.restoring.promise;
    const generation = this.advance();
    this.publish({ status: "loading" });
    const promise = (async () => {
      try {
        const token = await this.options.store.read();
        this.assertCurrent(generation);
        if (!token) {
          this.publish({ status: "signed-out" });
          return;
        }
        this.refreshToken = token;
        await this.getAccessToken();
      } catch {
        if (generation !== this.snapshot.generation) return;
        this.publish({
          status: "error",
          retryAction: "restore",
          error: "Your saved session could not be checked. Check your connection and retry.",
        });
      }
    })();
    this.restoring = { generation, promise };
    void promise.finally(() => {
      if (this.restoring?.promise === promise) this.restoring = undefined;
    });
    return promise;
  };

  signIn = (identifier: string, password: string) =>
    this.signInExternal((signal) =>
      this.options.api.login({ identifier: identifier.trim(), password }, { signal }),
    );

  signInExternal = async (
    exchange: (signal: AbortSignal) => Promise<Tokens>,
    expectedGeneration?: number,
  ) => {
    if (
      expectedGeneration !== undefined &&
      (expectedGeneration !== this.snapshot.generation || this.snapshot.status !== "signed-out")
    )
      throw new ConnectError("Session changed", Code.Canceled);
    if (this.snapshot.userId) this.cleanupUsers.add(this.snapshot.userId);
    const generation = this.advance();
    const signal = this.controller.signal;
    this.publish({ status: "loading" });
    try {
      await this.persist(generation, () => this.clearSavedData());
      this.assertCurrent(generation);
    } catch (error) {
      if (generation === this.snapshot.generation)
        this.publish({
          status: "error",
          retryAction: "logout",
          error: "Your previous saved session could not be removed. Retry signing out.",
        });
      throw error;
    }
    try {
      const result = await exchange(signal);
      await this.accept(generation, result);
    } catch (error) {
      if (generation === this.snapshot.generation) this.publish({ status: "signed-out" });
      throw error;
    }
  };

  private async removeSavedSession(generation: number) {
    try {
      await this.persist(generation, () => this.clearSavedData());
      this.assertCurrent(generation);
      this.publish({ status: "signed-out" });
    } catch (error) {
      if (generation === this.snapshot.generation)
        this.publish({
          status: "error",
          retryAction: "logout",
          error:
            "Your saved session could not be removed. Retry signing out before sharing this device.",
        });
      throw error;
    }
  }

  private async clearSavedData() {
    const results = await Promise.allSettled([
      this.options.store.remove(),
      ...[...this.cleanupUsers].map(async (userId) => {
        await this.options.clearLocalData?.(userId);
        this.cleanupUsers.delete(userId);
      }),
    ]);
    for (const result of results) if (result.status === "rejected") throw result.reason;
  }

  private async revokeRemoteSession(tokens: Tokens, expiresAt: number, userId?: string) {
    const credentials =
      tokens.accessToken && expiresAt > this.now() + 30_000
        ? tokens
        : await this.options.api.refreshToken({ refreshToken: tokens.refreshToken });
    const claims = sessionClaims(credentials.accessToken);
    if (!credentials.refreshToken || (userId && claims.userId !== userId))
      throw new ConnectError("Invalid revocation session", Code.Unauthenticated);
    const result = await this.options.api.logout(
      { refreshToken: credentials.refreshToken },
      { headers: { authorization: `Bearer ${credentials.accessToken}` } },
    );
    if (!result.success)
      throw new ConnectError("The server did not confirm sign out", Code.Unknown);
  }

  logOut = (): Promise<void> => {
    if (this.revoking?.generation === this.snapshot.generation) return this.revoking.promise;
    const promise = this.performLogOut();
    this.revoking = { generation: this.snapshot.generation, promise };
    const clear = () => {
      if (this.revoking?.promise === promise) this.revoking = undefined;
    };
    void promise.then(clear, clear);
    return promise;
  };

  private async performLogOut() {
    const tokens = { accessToken: this.accessToken ?? "", refreshToken: this.refreshToken ?? "" };
    const expiresAt = this.expiresAt;
    const userId = this.snapshot.userId;
    if (userId) this.cleanupUsers.add(userId);
    const generation = this.advance();
    this.publish({ status: "loading" });
    const results = await Promise.allSettled([
      this.removeSavedSession(generation),
      tokens.refreshToken ? this.revokeRemoteSession(tokens, expiresAt, userId) : Promise.resolve(),
    ]);
    if (
      results[1].status === "rejected" &&
      generation === this.snapshot.generation &&
      this.snapshot.status === "signed-out"
    )
      this.publish({
        status: "signed-out",
        error: "Signed out on this device. The server session could not be revoked.",
      });
    for (const result of results) if (result.status === "rejected") throw result.reason;
  }

  retry = () => (this.snapshot.retryAction === "logout" ? this.logOut() : this.restore());

  suspend = () => {
    this.advance();
  };
}
