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
import { workoutDrafts } from "../workout/drafts";
import { AuthSession, type AuthSnapshot } from "./auth-session";
import { secureTokenStore } from "./session";

type AuthContextValue = AuthSnapshot & {
  clients?: MobileClients;
  sessionKey?: string;
  accountSignal?: AbortSignal;
  signIn(identifier: string, password: string): Promise<void>;
  logOut(): Promise<void>;
  retry(): Promise<void>;
};
type Configuration = {
  clients?: MobileClients;
  session?: AuthSession;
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
      const session = new AuthSession({
        api: createPublicAuthClient(url),
        store: secureTokenStore,
        clearLocalData: async (userId) => {
          await Promise.all([
            workoutDrafts.clearUser(userId),
            clearArenaPlan(userId),
            formDrafts.clearUser(userId),
            ...(nativePushConfigured ? [pushSession.clearUser(userId)] : []),
          ]);
        },
        onSessionChange: () => {
          void queryClient.cancelQueries();
          queryClient.clear();
        },
      });
      return {
        session,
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
        logOut: async () => {
          if (nativePushConfigured && snapshot.userId && session && configuration.clients)
            await pushSession.disable(
              snapshot.userId,
              configuration.clients.notifications,
              session.getSignal(),
              true,
            );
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
