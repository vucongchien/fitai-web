import { Code, ConnectError } from "@connectrpc/connect";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useAccountWrite } from "../api/use-account-write";
import { useAuth, useClients } from "../auth/provider";
import { numeric } from "../nutrition/model";
import { Action, Body, ErrorMessage, Field } from "../ui/primitives";
import { ImageUpload } from "./image-upload";

export function MetricsForm({ onReview }: { onReview(): void }) {
  const clients = useClients();
  const { sessionKey, userId } = useAuth();
  const cache = useQueryClient();
  const write = useAccountWrite();
  const [weight, setWeight] = useState("");
  const [fat, setFat] = useState("");
  const [photo, setPhoto] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  function save() {
    try {
      const weightKg = numeric(weight, "Weight", 20, 300);
      const bodyFatPercent = fat.trim() ? numeric(fat, "Body fat", 1, 70) : 0;
      setError("");
      void write.run(
        async (signal) => {
          const response = await clients.profile.logPeriodicMetrics(
            { weightKg, bodyFatPercent, progressPhotoUrl: photo },
            { signal },
          );
          if (!response.logId || response.userId !== userId || response.syncStatus !== "SYNCED")
            throw new ConnectError("The server did not confirm this measurement.", Code.Unknown);
          return response;
        },
        () => {
          setSaved(true);
          void cache.invalidateQueries({ queryKey: [sessionKey, "metrics"] });
          void cache.invalidateQueries({ queryKey: [sessionKey, "profile"] });
        },
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check the measurements.");
    }
  }
  if (saved) return <Body>Measurement saved. Your history will update from the server.</Body>;
  return (
    <>
      <Field
        label="Weight (kg)"
        value={weight}
        onChangeText={setWeight}
        keyboardType="decimal-pad"
        editable={!write.locked}
      />
      <Field
        label="Body fat (%, optional)"
        value={fat}
        onChangeText={setFat}
        keyboardType="decimal-pad"
        editable={!write.locked}
      />
      <ImageUpload
        label="Add progress photo (optional)"
        value={photo}
        onChange={setPhoto}
        disabled={write.locked}
      />
      {error || write.error ? <ErrorMessage>{error || write.error}</ErrorMessage> : null}
      <Action
        title={write.pending ? "Saving measurement…" : "Save measurement"}
        disabled={write.locked}
        onPress={save}
      />
      {write.uncertain ? <Action title="Review latest measurements" onPress={onReview} /> : null}
    </>
  );
}
