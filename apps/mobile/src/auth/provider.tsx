import { focusManager, useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  use,
  useEffect,
  useState,
  useSyncExternalStore,
  type PropsWithChildren,
} from "react";
import { AppState } from "react-native";

import { createMobileClients, createPublicAuthClient, type MobileClients } from "../api/clients";
import { clearArenaPlan } from "../arena/plan-store";
import { formDrafts } from "../forms/drafts";
import { nativePushConfigured, pushSession } from "../notifications/native-push";
import { cameraCheckpoints } from "../workout/camera-checkpoints";
import { workoutDrafts } from "../workout/drafts";
import { AuthSession, type AuthSnapshot } from "./auth-session";
import { createNativeOAuth, oauthAttempts } from "./native-oauth";
import type { OAuthProvider } from "./oauth-flow";
import { secureTokenStore } from "./session";

type AuthContextValue = AuthSnapshot & {
  clients?: MobileClients;
  sessionKey?: string;
  accountSignal?: AbortSignal;
  signIn(identifier: string, password: string): Promise<void>;
  signInWithProvider(provider: OAuthProvider): Promise<void>;
  finishProviderLogin(url: string): Promise<void>;
  adoptTokens(tokens: { accessToken: string; refreshToken: string }): Promise<void>;
  logOut(): Promise<void>;
  retry(): Promise<void>;
};
type Configuration = {
  clients?: MobileClients;
  session?: AuthSession;
  oauth?: ReturnType<typeof createNativeOAuth>;
  getSnapshot(): AuthSnapshot;
  subscribe(listener: () => void): () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const noSubscription = () => () => undefined;
async function unavailable(): Promise<never> {
  throw new Error("RPC configuration is missing.");
}

export function AuthProvider({ children }: PropsWithChildren) {
  const queryClient = useQueryClient();
  const [configuration] = useState<Configuration>(() => {
    try {
      const url = process.env.EXPO_PUBLIC_RPC_URL ?? "";
      const publicApi = createPublicAuthClient(url);
      const session = new AuthSession({
        api: publicApi,
        store: secureTokenStore,
        clearLocalData: async (userId) => {
          await Promise.all([
            workoutDrafts.clearUser(userId),
            cameraCheckpoints.clearUser(userId),
            clearArenaPlan(userId),
            formDrafts.clearUser(userId),
            oauthAttempts.remove(),
          ]);
          if (nativePushConfigured) void pushSession.clearUser(userId).catch(() => undefined);
        },
        onSessionChange: () => {
          void queryClient.cancelQueries();
          queryClient.clear();
        },
      });
      return {
        session,
        oauth:
          process.env.EXPO_PUBLIC_ENABLE_OAUTH === "1"
            ? createNativeOAuth(publicApi, session)
            : undefined,
        clients: createMobileClients(url, session.getAccessToken, session.getSignal),
        getSnapshot: session.getSnapshot,
        subscribe: session.subscribe,
      };
    } catch (error) {
      const failure: AuthSnapshot = {
        status: "error",
        generation: 0,
        error: error instanceof Error ? error.message : "RPC configuration is invalid.",
      };
      return { getSnapshot: () => failure, subscribe: noSubscription };
    }
  });
  const snapshot = useSyncExternalStore(
    configuration.subscribe,
    configuration.getSnapshot,
    configuration.getSnapshot,
  );
  const session = configuration.session;
  useEffect(() => {
    if (!session) return;
    void session.restore();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") session.requireFreshToken();
      focusManager.setFocused(state === "active");
    });
    return () => {
      subscription.remove();
      session.suspend();
    };
  }, [session]);
  return (
    <AuthContext
      value={{
        ...snapshot,
        clients: configuration.clients,
        sessionKey: snapshot.userId ? `${snapshot.userId}:${snapshot.generation}` : undefined,
        accountSignal: session?.getSignal(),
        signIn: session?.signIn ?? unavailable,
        signInWithProvider: configuration.oauth?.start ?? unavailable,
        finishProviderLogin: configuration.oauth?.complete ?? unavailable,
        adoptTokens: session?.adoptTokens ?? unavailable,
        logOut: async () => {
          if (session && session.getSnapshot().generation !== snapshot.generation) return;
          if (nativePushConfigured && snapshot.userId && session && configuration.clients) {
            const cleanup = pushSession.disable(
              snapshot.userId,
              configuration.clients.notifications,
              session.getSignal(),
              true,
            );
            await new Promise<void>((resolve) => {
              const timeout = setTimeout(resolve, 1_500);
              const finish = () => {
                clearTimeout(timeout);
                resolve();
              };
              void cleanup.then(finish, finish);
            });
            if (session.getSnapshot().generation !== snapshot.generation) return;
          }
          await (session?.logOut ?? unavailable)();
        },
        retry: session?.retry ?? unavailable,
      }}
    >
      {children}
    </AuthContext>
  );
}

export function useAuth() {
  const context = use(AuthContext);
  if (!context) throw new Error("AuthProvider is missing.");
  return context;
}

export function useClients() {
  const { clients } = useAuth();
  if (!clients) throw new Error("RPC configuration is missing.");
  return clients;
}
