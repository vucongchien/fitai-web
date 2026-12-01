import { ConnectError, Code } from "@connectrpc/connect";
import type { MealOption } from "@fitai/contracts/contracts/core/nutrition/v1/message/nutrition_messages_pb";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";

import { useAccountWrite } from "../api/use-account-write";
import { useAuth, useClients } from "../auth/provider";
import { Choice, Choices } from "../ui/choice";
import { Action, Body, ErrorMessage, Field } from "../ui/primitives";
import { mealRequest, mealTypes, titleCase, type MealType } from "./model";

export function LogMeal({ option, type = "LUNCH" }: { option?: MealOption; type?: MealType }) {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const cache = useQueryClient();
  const write = useAccountWrite();
  const [name, setName] = useState(option?.mealName ?? "");
  const [slot, setSlot] = useState(type);
  const [numbers, setNumbers] = useState({
    calories: option ? String(option.calories) : "",
    protein: String(option?.protein ?? 0),
    carbs: String(option?.carbs ?? 0),
    fat: String(option?.fat ?? 0),
  });
  const [validation, setValidation] = useState("");
  const [saved, setSaved] = useState(false);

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
      <Field
        label="Meal name"
        value={name}
        onChangeText={setName}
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
              if (!write.locked) setSlot(item);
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
          onChangeText={(value) => setNumbers({ ...numbers, [field]: value })}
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
