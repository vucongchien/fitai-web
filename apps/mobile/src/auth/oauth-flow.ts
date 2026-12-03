import { Code, ConnectError, type Client } from "@connectrpc/connect";
import type { AuthService } from "@fitai/contracts/contracts/generic/auth/v1/service/auth_service_pb";

import type { AuthSession } from "./auth-session";

export type OAuthProvider = "google" | "facebook";
export type OAuthAttempt = {
  provider: OAuthProvider;
  verifier: string;
  state: string;
  returnUri: string;
  createdAt: number;
};
export interface OAuthAttemptStore {
  read(): Promise<OAuthAttempt | undefined>;
  write(value: OAuthAttempt): Promise<void>;
  remove(): Promise<void>;
}
type OAuthApi = Pick<Client<typeof AuthService>, "getMobileOAuthLoginURL" | "loginWithMobileOAuth">;
type BrowserResult = { type: string; url?: string };

export function oauthReturnUrl(value: string) {
  if (!/^fitai(?:-(?:development|preview|e2e))?:\/\/oauth-return$/.test(value))
    throw new Error("Mobile sign-in return URL is invalid.");
  return value;
}

export class MobileOAuthFlow {
  private starting?: Promise<void>;
  private completing?: { state: string; work: Promise<void> };
  private generation?: number;
  constructor(
    private readonly options: {
      api: OAuthApi;
      session: AuthSession;
      store: OAuthAttemptStore;
      returnUri: string;
      proof(): Promise<{ verifier: string; challenge: string }>;
      open(url: string, returnUri: string): Promise<BrowserResult>;
    },
  ) {}

  start = (provider: OAuthProvider): Promise<void> => {
    if (this.starting) return this.starting;
    const work = this.begin(provider);
    this.starting = work;
    void work
      .finally(() => {
        if (this.starting === work) this.starting = undefined;
      })
      .catch(() => undefined);
    return work;
  };

  private async begin(provider: OAuthProvider) {
    const { session, api, store } = this.options;
    if (session.getSnapshot().status !== "signed-out")
      throw new ConnectError("Finish the current session first.", Code.FailedPrecondition);
    const generation = session.getSnapshot().generation;
    this.generation = generation;
    const signal = session.getSignal();
    const returnUri = oauthReturnUrl(this.options.returnUri);
    const proof = await this.options.proof();
    const response = await api.getMobileOAuthLoginURL(
      {
        provider,
        codeChallenge: proof.challenge,
        returnUri,
      },
      { signal },
    );
    if (signal.aborted || session.getSnapshot().generation !== generation)
      throw new ConnectError("Session changed", Code.Canceled);
    const login = new URL(response.loginUrl);
    const host = provider === "google" ? "accounts.google.com" : "www.facebook.com";
    if (
      login.protocol !== "https:" ||
      login.hostname !== host ||
      login.port ||
      login.username ||
      login.password ||
      !response.state.startsWith("m1.") ||
      response.state.length > 4096 ||
      login.searchParams.get("state") !== response.state
    )
      throw new Error("The server returned an invalid sign-in destination.");
    await store.write({
      provider,
      verifier: proof.verifier,
      state: response.state,
      returnUri,
      createdAt: Date.now(),
    });
    if (signal.aborted || session.getSnapshot().generation !== generation) {
      await store.remove();
      throw new ConnectError("Session changed", Code.Canceled);
    }
    const result = await this.options.open(login.href, returnUri);
    if (result.type === "success" && result.url) {
      await this.complete(result.url);
    } else {
      const pending = await store.read();
      if (pending?.state === response.state) await store.remove();
    }
  }

  complete = async (value: string): Promise<void> => {
    const url = new URL(value);
    const state = url.searchParams.get("state") ?? "";
    if (this.completing?.state === state) return this.completing.work;
    const work = this.exchange(url, state);
    this.completing = { state, work };
    return work;
  };

  private async exchange(url: URL, state: string) {
    const { api, session, store } = this.options;
    const pending = await store.read();
    if (
      !pending ||
      !state ||
      url.searchParams.getAll("state").length !== 1 ||
      pending.state !== state ||
      pending.returnUri !== oauthReturnUrl(this.options.returnUri) ||
      `${url.protocol}//${url.host}${url.pathname}` !== pending.returnUri ||
      url.username ||
      url.password ||
      url.hash ||
      Date.now() < pending.createdAt ||
      Date.now() - pending.createdAt > 10 * 60_000
    )
      throw new Error("This sign-in has expired. Start a new sign-in.");
    if (
      session.getSnapshot().status !== "signed-out" ||
      (this.generation !== undefined && this.generation !== session.getSnapshot().generation)
    )
      throw new ConnectError("Session changed", Code.Canceled);
    const generation = session.getSnapshot().generation;
    await store.remove();
    if (url.searchParams.has("error")) throw new Error("Sign-in was canceled. Please try again.");
    const code = url.searchParams.get("code");
    if (!code || code.length > 4096 || url.searchParams.getAll("code").length !== 1)
      throw new Error("The sign-in response is incomplete.");
    await session.signInExternal(
      (signal) =>
        api.loginWithMobileOAuth(
          {
            provider: pending.provider,
            code,
            state,
            codeVerifier: pending.verifier,
          },
          { signal },
        ),
      generation,
    );
  }
}
