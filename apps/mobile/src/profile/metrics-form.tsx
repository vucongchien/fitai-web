import { Code, ConnectError } from "@connectrpc/connect";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { mobileKeys } from "../api/query-keys";
import { useAuth, useClients } from "../auth/provider";
import { DraftNotice } from "../forms/draft-notice";
import { usePersistentForm } from "../forms/use-persistent-form";
import { numeric } from "../nutrition/model";
import { Action, Body, ErrorMessage, Field } from "../ui/primitives";
import { ImageUpload } from "./image-upload";

export function MetricsForm({ onReview }: { onReview(): void }) {
  const clients = useClients();
  const { sessionKey, userId } = useAuth();
  const cache = useQueryClient();
  const form = usePersistentForm("metrics", { weight: "", fat: "", photo: "" });
  const write = form.write;
  const { weight, fat, photo } = form.value;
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
          void cache.invalidateQueries({ queryKey: mobileKeys.profile(sessionKey) });
        },
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check the measurements.");
    }
  }
  if (saved) return <Body>Measurement saved. Your history will update from the server.</Body>;
  return (
    <>
      <DraftNotice loading={form.loading} uncertain={write.uncertain} onDiscard={form.discard} />
      <Field
        label="Weight (kg)"
        value={weight}
        onChangeText={(weight) => form.change({ weight })}
        keyboardType="decimal-pad"
        editable={!write.locked}
      />
      <Field
        label="Body fat (%, optional)"
        value={fat}
        onChangeText={(fat) => form.change({ fat })}
        keyboardType="decimal-pad"
        editable={!write.locked}
      />
      <ImageUpload
        label="Add progress photo (optional)"
        value={photo}
        onChange={(photo) => form.change({ photo })}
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
