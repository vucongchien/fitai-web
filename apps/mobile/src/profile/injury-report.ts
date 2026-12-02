import { Code, ConnectError } from "@connectrpc/connect";
import type { ReportInjuryRequest } from "@fitai/contracts/contracts/supporting/profile/v1/message/profile_messages_pb";

import type { MobileClients } from "../api/clients";

type InjuryClient = MobileClients["profile"];
export type InjuryDraft = Pick<ReportInjuryRequest, "region" | "side" | "severity" | "notes">;

export async function readInjuryHistory(
  client: InjuryClient,
  userId: string | undefined,
  signal?: AbortSignal,
) {
  const response = await client.getInjuryHistory({}, { signal });
  if (response.userId !== userId)
    throw new ConnectError("Injury history could not be confirmed for this account.", Code.Unknown);
  return response;
}

export async function reportInjury(
  client: InjuryClient,
  userId: string | undefined,
  draft: InjuryDraft,
  signal?: AbortSignal,
) {
  const response = await client.reportInjury(draft, { signal, timeoutMs: 8_000 });
  if (!response.success || !response.injuryId)
    throw new ConnectError("Injury report could not be confirmed.", Code.Unknown);
  const history = await readInjuryHistory(client, userId, signal);
  if (
    !history.injuries.some((injury) => injury.injuryId === response.injuryId && !injury.isRecovered)
  )
    throw new ConnectError(
      "The report is not visible yet. Reload history before reporting it again.",
      Code.Unknown,
    );
  return history;
}
