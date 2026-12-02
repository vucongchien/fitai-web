import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";

import { useAccountWrite } from "../api/use-account-write";
import { useAuth, useClients } from "../auth/provider";
import { notificationSettings, type NotificationSettings } from "../notifications/model";
import { nativePushConfigured, pushSession } from "../notifications/native-push";
import { PushSettings } from "../notifications/push-settings";
import {
  Action,
  Body,
  colors,
  ErrorMessage,
  Field,
  Loading,
  Screen,
  styles,
} from "../ui/primitives";

function Channel({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled: boolean;
}) {
  return (
    <View style={local.channel}>
      <Text style={styles.label}>{label}</Text>
      <Switch
        style={local.toggle}
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: colors.blue, false: colors.border }}
      />
    </View>
  );
}

function SettingsForm({ initial, reload }: { initial: NotificationSettings; reload: () => void }) {
  const clients = useClients();
  const { sessionKey, userId, accountSignal } = useAuth();
  const cache = useQueryClient();
  const write = useAccountWrite();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  function change(patch: Partial<NotificationSettings>) {
    setValue((current) => ({ ...current, ...patch }));
    setSaved(false);
  }
  function save() {
    setError("");
    setSaved(false);
    try {
      const request = notificationSettings(value);
      void write.run(
        async (signal) => {
          if (!request.enablePush && nativePushConfigured && userId && accountSignal)
            await pushSession.disable(userId, clients.notifications, accountSignal);
          const response = await clients.notifications.updateNotificationSettings(request, {
            signal,
          });
          if (!response.success) throw new Error("The server did not confirm your preferences.");
          return response;
        },
        () => {
          setSaved(true);
          void cache.invalidateQueries({ queryKey: [sessionKey, "notification-settings"] });
        },
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check your preferences.");
    }
  }
  return (
    <>
      <Body>
        Choose your FITAI notification channels. Push delivery also requires device permission and
        registration.
      </Body>
      <Channel
        label="Push notifications"
        value={value.enablePush}
        disabled={write.locked}
        onChange={(enablePush) => change({ enablePush })}
      />
      <PushSettings enabled={initial.enablePush} />
      <Channel
        label="Email notifications"
        value={value.enableEmail}
        disabled={write.locked}
        onChange={(enableEmail) => change({ enableEmail })}
      />
      <Channel
        label="SMS notifications"
        value={value.enableSms}
        disabled={write.locked}
        onChange={(enableSms) => change({ enableSms })}
      />
      <Body>Quiet hours use server time. Leave both times empty to turn quiet hours off.</Body>
      <Field
        label="Quiet hours start (HH:MM)"
        value={value.quietHoursStart}
        editable={!write.locked}
        autoCapitalize="none"
        maxLength={5}
        onChangeText={(quietHoursStart) => change({ quietHoursStart })}
      />
      <Field
        label="Quiet hours end (HH:MM)"
        value={value.quietHoursEnd}
        editable={!write.locked}
        autoCapitalize="none"
        maxLength={5}
        onChangeText={(quietHoursEnd) => change({ quietHoursEnd })}
      />
      {error || write.error ? <ErrorMessage>{error || write.error}</ErrorMessage> : null}
      {saved ? <Body>Your notification preferences were saved.</Body> : null}
      <Action
        title={write.pending ? "Saving preferences…" : "Save notification preferences"}
        disabled={write.locked}
        onPress={save}
      />
      <Action
        title="Reload saved preferences and discard edits"
        variant="secondary"
        disabled={write.pending}
        onPress={reload}
      />
    </>
  );
}

export default function NotificationSettingsScreen() {
  const clients = useClients();
  const { sessionKey, userId, accountSignal } = useAuth();
  const [revision, setRevision] = useState(0);
  const settings = useQuery({
    queryKey: [sessionKey, "notification-settings"],
    queryFn: async ({ signal }) => {
      const response = await clients.notifications.getNotificationSettings({}, { signal });
      if (response.userId !== userId)
        throw new Error("These preferences belong to another account.");
      return response;
    },
  });
  async function reload() {
    const result = await settings.refetch();
    if (!accountSignal?.aborted && result.isSuccess) setRevision((current) => current + 1);
  }
  return (
    <Screen title="Choose what reaches you.">
      {settings.isPending ? (
        <Loading label="Loading notification preferences…" />
      ) : settings.isError && !settings.data ? (
        <>
          <ErrorMessage>Could not load your saved preferences.</ErrorMessage>
          <Action
            title="Retry preferences"
            onPress={() => {
              void reload();
            }}
          />
        </>
      ) : settings.data ? (
        <SettingsForm
          key={`${sessionKey}:${revision}`}
          initial={settings.data}
          reload={() => {
            void reload();
          }}
        />
      ) : null}
      {settings.isRefetchError && settings.data ? (
        <ErrorMessage>Could not reload saved preferences. Your edits have been kept.</ErrorMessage>
      ) : null}
    </Screen>
  );
}

const local = StyleSheet.create({
  toggle: { minHeight: 48, minWidth: 48 },
  channel: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
});
