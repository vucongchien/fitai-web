import { ConnectError, Code } from "@connectrpc/connect";
import type { MealOption } from "@fitai/contracts/contracts/core/nutrition/v1/message/nutrition_messages_pb";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert } from "react-native";

import { useAuth, useClients } from "../auth/provider";
import { DraftNotice } from "../forms/draft-notice";
import type { FormDraft } from "../forms/draft-store";
import { formDrafts } from "../forms/drafts";
import { usePersistentForm } from "../forms/use-persistent-form";
import { Choice, Choices } from "../ui/choice";
import { Action, Body, ErrorMessage, Field } from "../ui/primitives";
import { mealRequest, mealTypes, titleCase, type MealType } from "./model";

export function LogMeal({
  day,
  option,
  type = "LUNCH",
}: {
  day: string;
  option?: MealOption;
  type?: MealType;
}) {
  const { sessionKey } = useAuth();
  const [slot, setSlot] = useState(type);
  const selection = option
    ? JSON.stringify([
        option.mealName,
        option.priceTier,
        option.calories,
        option.protein,
        option.carbs,
        option.fat,
      ])
    : "custom";
  const kind = `meal:${day}:${slot}:${selection}` as const;
  return (
    <MealForm
      key={`${sessionKey}:${kind}`}
      kind={kind}
      slot={slot}
      onSlot={setSlot}
      option={option}
    />
  );
}

function MealForm({
  kind,
  slot,
  option,
  onSlot,
}: {
  kind: `meal:${string}`;
  slot: MealType;
  option?: MealOption;
  onSlot: (value: MealType) => void;
}) {
  const clients = useClients();
  const { sessionKey, userId, accountSignal } = useAuth();
  const cache = useQueryClient();
  const form = usePersistentForm(kind, {
    name: option?.mealName ?? "",
    calories: option ? String(option.calories) : "",
    protein: String(option?.protein ?? 0),
    carbs: String(option?.carbs ?? 0),
    fat: String(option?.fat ?? 0),
  });
  const write = form.write;
  const { name, calories, protein, carbs, fat } = form.value;
  const numbers = { calories, protein, carbs, fat };
  const [validation, setValidation] = useState("");
  const [saved, setSaved] = useState(false);
  const [legacy, setLegacy] = useState<FormDraft>();
  useEffect(() => {
    if (!userId || !accountSignal) return;
    let current = true;
    void formDrafts.read(userId, "meal", accountSignal).then(
      (draft) => {
        if (current && !accountSignal.aborted) setLegacy(draft);
      },
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [userId, accountSignal]);

  function discardLegacy() {
    if (!legacy || !userId || !accountSignal) return;
    Alert.alert(
      "Discard previous meal draft?",
      "Check your meal history first if the previous save may have completed.",
      [
        { text: "Keep", style: "cancel" },
        {
          text: "Discard",
          style: "destructive",
          onPress: () => {
            void formDrafts.remove(userId, "meal", legacy.values, accountSignal).then(
              () => {
                if (!accountSignal.aborted) setLegacy(undefined);
              },
              () => setValidation("The previous draft could not be removed."),
            );
          },
        },
      ],
    );
  }

  function save() {
    try {
      const request = mealRequest(name, slot, numbers);
      setValidation("");
      void write.run(
        async (signal) => {
          const response = await clients.nutrition.logMeal(request, { signal });
          if (!response.success || !response.mealLogId)
            throw new ConnectError("The server did not confirm the meal entry.", Code.Unknown);
          return response;
        },
        () => {
          setSaved(true);
          void cache.invalidateQueries({ queryKey: [sessionKey, "nutrition"] });
        },
      );
    } catch (cause) {
      setValidation(cause instanceof Error ? cause.message : "Check the meal details.");
    }
  }

  if (saved) return <Body>Meal saved. Your totals will update from the server.</Body>;
  return (
    <>
      <Body>
        Log one portion, with its calories and macros. The server records the current time.
      </Body>
      <DraftNotice loading={form.loading} uncertain={write.uncertain} onDiscard={form.discard} />
      {legacy ? (
        <>
          <Body>
            Previous draft for review: {legacy.values.name || "Unnamed meal"} (
            {legacy.values.slot || "meal"})
          </Body>
          <Action title="Discard previous meal draft" variant="secondary" onPress={discardLegacy} />
        </>
      ) : null}
      <Field
        label="Meal name"
        value={name}
        onChangeText={(name) => form.change({ name })}
        editable={!write.locked}
        maxLength={200}
      />
      <Choices title="Meal">
        {mealTypes.map((item) => (
          <Choice
            key={item}
            role="radio"
            label={titleCase(item)}
            selected={slot === item}
            onPress={() => {
              if (!write.locked) onSlot(item);
            }}
          />
        ))}
      </Choices>
      {(["calories", "protein", "carbs", "fat"] as const).map((field) => (
        <Field
          key={field}
          label={field === "calories" ? "Calories (kcal)" : `${titleCase(field)} (g)`}
          value={numbers[field]}
          keyboardType="decimal-pad"
          editable={!write.locked}
          onChangeText={(value) => form.change({ [field]: value })}
        />
      ))}
      {validation || write.error ? <ErrorMessage>{validation || write.error}</ErrorMessage> : null}
      <Action
        title={write.pending ? "Saving meal…" : "Save meal"}
        disabled={write.locked}
        onPress={save}
      />
      {write.uncertain ? (
        <Action title="Check meal history" onPress={() => router.push("/nutrition-history")} />
      ) : null}
    </>
  );
}
