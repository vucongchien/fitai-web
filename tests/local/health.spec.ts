import { createClient } from "@connectrpc/connect";
import { createConnectTransport } from "@connectrpc/connect-web";
import { expect, it } from "vitest";

import { AuthService } from "../../src/shared/api/gen/contracts/generic/auth/v1/service/auth_service_pb";
import {
  JointRegion,
  BodySide,
  InjurySeverity,
} from "../../src/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";
import { ProfileService } from "../../src/shared/api/gen/contracts/supporting/profile/v1/service/profile_service_pb";
import { registerLocal } from "./verified-account";

it("persists injury report and recovery for a disposable local account", async () => {
  const origin = process.env.FITAI_LOCAL_RPC_URL ?? "http://127.0.0.1:18000";
  if (origin !== "http://127.0.0.1:18000")
    throw new Error("Health integration requires the isolated loopback gateway.");
  const auth = createClient(AuthService, createConnectTransport({ baseUrl: origin }));
  const identifier = `mobile-health-${crypto.randomUUID()}@example.invalid`;
  const password = `${crypto.randomUUID()}-Local!`;
  await registerLocal(auth, identifier, password, "Disposable mobile health test");
  const login = await auth.login({ identifier, password });
  const profile = createClient(
    ProfileService,
    createConnectTransport({
      baseUrl: origin,
      interceptors: [
        (next) => (request) => {
          request.header.set("authorization", `Bearer ${login.accessToken}`);
          return next(request);
        },
      ],
    }),
  );
  await expect
    .poll(
      async () => {
        try {
          return (await profile.getProfile({})).userId === login.userId;
        } catch {
          return false;
        }
      },
      { timeout: 12000, interval: 400 },
    )
    .toBe(true);
  const report = await profile.reportInjury({
    region: JointRegion.SHOULDER,
    side: BodySide.BOTH,
    severity: InjurySeverity.MILD,
    notes: "Disposable integration report",
  });
  expect(report.success && Boolean(report.injuryId)).toBe(true);
  const active = await profile.getInjuryHistory({});
  expect(active.userId).toBe(login.userId);
  expect(
    active.injuries.some((item) => item.injuryId === report.injuryId && !item.isRecovered),
  ).toBe(true);
  expect((await profile.recoverInjury({ injuryId: report.injuryId })).success).toBe(true);
  expect(
    (await profile.getInjuryHistory({})).injuries.some(
      (item) => item.injuryId === report.injuryId && item.isRecovered,
    ),
  ).toBe(true);
});
