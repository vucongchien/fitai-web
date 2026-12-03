import { Code, ConnectError, createClient } from "@connectrpc/connect";
import { createConnectTransport } from "@connectrpc/connect-web";
import { expect, it } from "vitest";

import { NutritionService } from "../../src/shared/api/gen/contracts/core/nutrition/v1/service/nutrition_service_pb";
import { AuthService } from "../../src/shared/api/gen/contracts/generic/auth/v1/service/auth_service_pb";
import { registerLocal } from "./verified-account";

const origin = process.env.FITAI_LOCAL_RPC_URL ?? "http://127.0.0.1:18000";
if (origin !== "http://127.0.0.1:18000")
  throw new Error("Nutrition integration requires the isolated loopback gateway.");

const auth = createClient(AuthService, createConnectTransport({ baseUrl: origin }));
const nutrition = (token?: string) =>
  createClient(
    NutritionService,
    createConnectTransport({
      baseUrl: origin,
      interceptors: [
        (next) => (request) => {
          if (token) request.header.set("authorization", `Bearer ${token}`);
          return next(request);
        },
      ],
    }),
  );

async function athlete() {
  const identifier = `mobile-nutrition-${crypto.randomUUID()}@example.invalid`;
  const password = `${crypto.randomUUID()}-Local!`;
  await registerLocal(auth, identifier, password, "Disposable meal schedule test");
  return nutrition((await auth.login({ identifier, password })).accessToken);
}

it("reads and persists meal times through the gateway without affecting another athlete", async () => {
  await expect(nutrition().getMealSchedule({})).rejects.toSatisfy(
    (error: unknown) => ConnectError.from(error).code === Code.Unauthenticated,
  );
  const [first, second] = await Promise.all([athlete(), athlete()]);
  const initial = await first.getMealSchedule({});
  expect(initial.schedules).toHaveLength(4);
  expect(initial.schedules.find((meal) => meal.mealType === "LUNCH")?.scheduledTime).toBe("12:00");
  const updated = await first.updateMealSchedule({
    schedules: [{ mealType: "LUNCH", scheduledTime: "12:37" }],
  });
  expect(updated.success).toBe(true);
  const [actual, separate] = await Promise.all([
    first.getMealSchedule({}),
    second.getMealSchedule({}),
  ]);
  expect(actual.schedules).toEqual(
    initial.schedules.map((meal) =>
      meal.mealType === "LUNCH" ? { ...meal, scheduledTime: "12:37" } : meal,
    ),
  );
  expect(separate.schedules).toEqual(initial.schedules);
});
