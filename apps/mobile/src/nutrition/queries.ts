import { queryOptions } from "@tanstack/react-query";

import type { MobileClients } from "../api/clients";
import { optionalResult } from "../api/read-result";

export function menuQuery(clients: MobileClients, session: string | undefined, day: string) {
  return queryOptions({
    queryKey: [session, "nutrition", "menu", day],
    queryFn: ({ signal }) => optionalResult(() => clients.nutrition.getTodayMenu({}, { signal })),
  });
}

export function summaryQuery(clients: MobileClients, session: string | undefined, day: string) {
  return queryOptions({
    queryKey: [session, "nutrition", "summary", day],
    queryFn: ({ signal }) =>
      optionalResult(() => clients.nutrition.getNutritionSummary({}, { signal })),
  });
}

export function historyQuery(
  clients: MobileClients,
  session: string | undefined,
  range: { startDate: string; endDate: string },
) {
  return queryOptions({
    queryKey: [session, "nutrition", "history", range],
    queryFn: ({ signal }) => clients.nutrition.getNutritionHistory(range, { signal }),
  });
}
