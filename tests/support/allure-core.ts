import * as allure from "allure-js-commons";

import type { AllureSeverity } from "./allure-taxonomy";

export interface CoreScenarioMeta {
  story: string;
  severity?: AllureSeverity;
  requirementId?: string;
  description?: string;
  params?: Record<string, string | number | boolean>;
}

export async function tagCoreScenario(meta: CoreScenarioMeta): Promise<void> {
  if (process.env.ALLURE !== "1") return;

  await allure.story(meta.story);
  if (meta.severity) {
    await allure.severity(meta.severity);
  }
  if (meta.requirementId) {
    await allure.tag(meta.requirementId);
  }
  if (meta.description) {
    await allure.description(meta.description);
  }
  if (meta.params) {
    for (const [key, value] of Object.entries(meta.params)) {
      await allure.parameter(key, String(value));
    }
  }
}

export async function coreStep<T>(name: string, body: () => T | Promise<T>): Promise<T> {
  if (process.env.ALLURE !== "1") {
    return body();
  }
  return allure.step(name, body);
}
