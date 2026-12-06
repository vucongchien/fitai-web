import { createClient } from "@connectrpc/connect";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { ShopView } from "@/features/gamification/ui/shop-view";
import type { GetShopResponse } from "@/shared/api/gen/contracts/supporting/gamification/v1/message/gamification_messages_pb";
import { GamificationService } from "@/shared/api/gen/contracts/supporting/gamification/v1/service/gamification_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAuthenticatedSession } from "@/shared/auth/session";
import { currentLocale } from "@/shared/i18n/server";

export const metadata = { title: "FitCoins Shop | FITAI" };

async function ShopContent() {
  const [session, locale] = await Promise.all([getAuthenticatedSession(), currentLocale()]);
  if (!session.accessToken || !session.userId) redirect("/login?redirect=/shop");

  let shop: GetShopResponse | null = null;
  try {
    const client = createClient(GamificationService, createServerTransport(session.accessToken));
    shop = await client.getShop({}, { timeoutMs: 5_000 });
  } catch {
    // The retry button goes through the authenticated browser transport.
  }

  return <ShopView initialShop={shop} userId={session.userId} locale={locale} />;
}

export default function ShopPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6" aria-busy="true">
          Loading FitCoins…
        </div>
      }
    >
      <ShopContent />
    </Suspense>
  );
}
