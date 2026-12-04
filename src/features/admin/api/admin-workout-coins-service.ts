"use server";

import { Code, ConnectError, createClient } from "@connectrpc/connect";

import type { LedgerEntry } from "@/shared/api/gen/contracts/supporting/gamification/v1/message/gamification_messages_pb";
import { GamificationService } from "@/shared/api/gen/contracts/supporting/gamification/v1/service/gamification_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAuthenticatedSession, isAdminRole } from "@/shared/auth/session";

const pageSize = 50;
const pagesPerLoad = 4;
const rpcOptions = { timeoutMs: 3_000 };

async function getAdminLedgerClient(userId: string) {
  const { accessToken, role } = await getAuthenticatedSession();
  if (!accessToken) {
    throw new ConnectError("Authentication required", Code.Unauthenticated);
  }
  if (!isAdminRole(role)) {
    throw new ConnectError("Administrator access required", Code.PermissionDenied);
  }
  if (typeof userId !== "string" || !userId.trim()) {
    throw new ConnectError("User ID is required", Code.InvalidArgument);
  }
  return createClient(GamificationService, createServerTransport(accessToken));
}

function workoutCredits(entries: LedgerEntry[], userId: string) {
  return entries.filter(
    (entry): entry is LedgerEntry & { referenceId: string } =>
      entry.userId === userId &&
      entry.reason === "EARN_WORKOUT" &&
      entry.amount > 0n &&
      Boolean(entry.id && entry.referenceId),
  );
}

export async function fetchAdminWorkoutCoinLedger(userId: string, startCursor: string) {
  const client = await getAdminLedgerClient(userId);
  const credits: {
    transaction: Pick<LedgerEntry, "id" | "amount"> & { referenceId: string };
    cursor: string;
  }[] = [];
  const visited = new Set<string>();
  let cursor = startCursor;

  for (let page = 0; page < pagesPerLoad; page += 1) {
    visited.add(cursor);
    const result = await client.listTransactions({ userId, limit: pageSize, cursor }, rpcOptions);
    for (const { id, amount, referenceId } of workoutCredits(result.entries, userId)) {
      credits.push({ transaction: { id, amount, referenceId }, cursor });
    }
    if (!result.nextCursor) {
      return { credits, nextCursor: undefined };
    }
    if (visited.has(result.nextCursor)) {
      throw new ConnectError("Ledger pagination repeated a cursor", Code.DataLoss);
    }
    cursor = result.nextCursor;
  }

  return { credits, nextCursor: cursor };
}

export async function fetchAdminWorkoutCoinTransaction(
  userId: string,
  transactionId: string,
  cursor: string,
) {
  const client = await getAdminLedgerClient(userId);
  if (typeof transactionId !== "string" || !transactionId.trim()) {
    throw new ConnectError("Transaction ID is required", Code.InvalidArgument);
  }

  const { entries } = await client.listTransactions(
    { userId, limit: pageSize, cursor },
    rpcOptions,
  );
  const entry = workoutCredits(entries, userId).find((item) => item.id === transactionId);
  if (!entry) return null;

  const { id, referenceId, amount, balanceAfter, createdAt } = entry;
  return { id, referenceId, amount, balanceAfter, createdAt };
}
