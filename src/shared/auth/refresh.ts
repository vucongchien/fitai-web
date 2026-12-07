import { createClient } from "@connectrpc/connect";

import { AuthService } from "@/shared/api/gen/contracts/generic/auth/v1/service/auth_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";

type RefreshedTokens = { accessToken: string; refreshToken: string };

const ROTATION_CACHE_TTL_MS = 10_000;
const MAX_ROTATION_CACHE_ENTRIES = 500;

const refreshFlightMap = new Map<string, Promise<RefreshedTokens>>();
// Short-lived cache avoids reuse-detection revocations when parallel requests arrive before Set-Cookie lands.
const recentRotations = new Map<string, { tokens: RefreshedTokens; expiresAt: number }>();

function pruneRecentRotations(now: number) {
  for (const [key, entry] of recentRotations) {
    if (entry.expiresAt <= now) {
      recentRotations.delete(key);
    }
  }
  while (recentRotations.size >= MAX_ROTATION_CACHE_ENTRIES) {
    const oldestKey = recentRotations.keys().next().value;
    if (oldestKey === undefined) break;
    recentRotations.delete(oldestKey);
  }
}

export function forgetRefreshToken(refreshToken: string) {
  recentRotations.delete(refreshToken);
}

export async function refreshSessionTokens(refreshToken: string): Promise<RefreshedTokens> {
  const now = Date.now();
  const cached = recentRotations.get(refreshToken);
  if (cached) {
    if (cached.expiresAt > now) {
      return cached.tokens;
    }
    recentRotations.delete(refreshToken);
  }

  let flight = refreshFlightMap.get(refreshToken);
  if (!flight) {
    flight = (async () => {
      try {
        const authClient = createClient(AuthService, createServerTransport());
        const refreshed = await authClient.refreshToken({ refreshToken });
        const tokens: RefreshedTokens = {
          accessToken: refreshed.accessToken,
          refreshToken: refreshed.refreshToken,
        };
        if (tokens.accessToken && tokens.refreshToken) {
          const completedAt = Date.now();
          pruneRecentRotations(completedAt);
          recentRotations.set(refreshToken, {
            tokens,
            expiresAt: completedAt + ROTATION_CACHE_TTL_MS,
          });
        }
        return tokens;
      } finally {
        refreshFlightMap.delete(refreshToken);
      }
    })();
    refreshFlightMap.set(refreshToken, flight);
  }
  return flight;
}
