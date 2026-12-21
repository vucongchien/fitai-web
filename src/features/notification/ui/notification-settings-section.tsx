"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import {
  getNotificationSettingsAction,
  type NotificationSettings,
  updateNotificationSettingsAction,
} from "@/features/notification/server/notification-actions";
import { TimeSelectPill } from "@/features/notification/ui/wheel-time-picker";
import {
  needsHomeScreenInstall,
  type PushStatus,
  usePushRegistration,
} from "@/shared/push/use-push-registration";
import { toast } from "@/shared/ui/toast";

interface NotificationSettingsSectionProps {
  initialSettings: NotificationSettings | null;
}

const DEFAULT_SETTINGS: NotificationSettings = {
  enablePush: true,
  enableEmail: true,
  enableSms: true,
  quietHoursStart: "",
  quietHoursEnd: "",
};

interface ChannelToggleRowProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onToggle: (nextValue: boolean) => void;
}

/** Why push is not reaching this device, or the plain description when nothing is wrong. */
function pushDescriptionKey(status: PushStatus, isOn: boolean) {
  switch (status) {
    case "asking":
      return "enabling";
    case "denied":
      return "blocked";
    case "failed":
      return "failed";
    case "unsupported":
      return needsHomeScreenInstall() ? "installFirst" : "unsupported";
    case "checking":
      return "description";
    default:
      return isOn ? "on" : "off";
  }
}

function ChannelToggleRow({
  id,
  label,
  description,
  checked,
  disabled = false,
  onToggle,
}: ChannelToggleRowProps) {
  return (
    <label
      htmlFor={id}
      className={`flex items-center justify-between gap-4 px-5 py-4 select-none ${
        disabled ? "cursor-not-allowed" : "cursor-pointer"
      }`}
    >
      <div className="min-w-0">
        <div className="text-[16px] font-bold text-neutral-800 leading-snug truncate">{label}</div>
        <div id={`${id}-description`} className="text-[13px] font-medium text-neutral-500 mt-0.5">
          {description}
        </div>
      </div>

      <span className={`switch ${disabled ? "opacity-50" : ""}`}>
        <input
          id={id}
          type="checkbox"
          aria-describedby={`${id}-description`}
          checked={checked}
          disabled={disabled}
          onChange={(e) => onToggle(e.target.checked)}
        />
        <span className="switch__track" aria-hidden="true" />
      </span>
    </label>
  );
}

export function NotificationSettingsSection({ initialSettings }: NotificationSettingsSectionProps) {
  const t = useTranslations("settings.notifications");
  const tCommon = useTranslations("common");
  const [loaded, setLoaded] = useState(initialSettings !== null);
  const [isRetrying, setIsRetrying] = useState(false);
  const [isSavingQuietHours, setIsSavingQuietHours] = useState(false);
  const [savedSettings, setSavedSettings] = useState<NotificationSettings>(
    initialSettings ?? DEFAULT_SETTINGS,
  );
  const [quietStart, setQuietStart] = useState(initialSettings?.quietHoursStart ?? "");
  const [quietEnd, setQuietEnd] = useState(initialSettings?.quietHoursEnd ?? "");
  const requestSeqRef = useRef(0);
  const latestSettingsRef = useRef(savedSettings);
  latestSettingsRef.current = savedSettings;
  const { status: pushStatus, enable: enableBrowserPush } = usePushRegistration();
  const pushOn = savedSettings.enablePush && pushStatus === "granted";
  const pushLocked = ["checking", "asking", "denied", "unsupported"].includes(pushStatus);

  const handleRetryLoad = async () => {
    if (isRetrying) {
      return;
    }
    setIsRetrying(true);
    try {
      const fresh = await getNotificationSettingsAction();
      setSavedSettings(fresh);
      setQuietStart(fresh.quietHoursStart);
      setQuietEnd(fresh.quietHoursEnd);
      setLoaded(true);
    } catch (err) {
      const message =
        err instanceof Error && err.message === "UNAUTHENTICATED"
          ? t("unauthenticatedError")
          : t("loadError");
      toast.error(message);
    } finally {
      setIsRetrying(false);
    }
  };

  const persistSettings = async (
    nextSettings: NotificationSettings,
    rollbackSettings: NotificationSettings,
    options?: { showSuccessToast?: boolean },
  ) => {
    const seq = ++requestSeqRef.current;
    setSavedSettings(nextSettings);

    try {
      const result = await updateNotificationSettingsAction(nextSettings);
      if (seq !== requestSeqRef.current) {
        return false;
      }

      if (!result.success) {
        setSavedSettings(rollbackSettings);
        setQuietStart(rollbackSettings.quietHoursStart);
        setQuietEnd(rollbackSettings.quietHoursEnd);
        toast.error(result.message || t("updateError"));
        return false;
      }

      if (options?.showSuccessToast) {
        toast.success(t("quietHoursUpdated"));
      }
      return true;
    } catch {
      if (seq === requestSeqRef.current) {
        setSavedSettings(rollbackSettings);
        setQuietStart(rollbackSettings.quietHoursStart);
        setQuietEnd(rollbackSettings.quietHoursEnd);
        toast.error(t("updateError"));
      }
      return false;
    }
  };

  const handleToggleChannel = (key: "enableEmail" | "enableSms", nextValue: boolean) => {
    const nextSettings: NotificationSettings = {
      ...savedSettings,
      [key]: nextValue,
    };
    void persistSettings(nextSettings, savedSettings);
  };

  const handleTogglePush = async (nextValue: boolean) => {
    if (nextValue && pushStatus !== "granted" && (await enableBrowserPush()) !== "granted") {
      return;
    }
    // Other channels can change while the browser dialog is open.
    const current = latestSettingsRef.current;
    if (current.enablePush !== nextValue) {
      await persistSettings({ ...current, enablePush: nextValue }, current);
    }
  };

  const quietHoursDirty =
    quietStart !== savedSettings.quietHoursStart || quietEnd !== savedSettings.quietHoursEnd;

  const handleSaveQuietHours = async () => {
    if ((quietStart && !quietEnd) || (!quietStart && quietEnd)) {
      toast.error(t("quietHoursBothRequired"));
      return;
    }

    setIsSavingQuietHours(true);
    try {
      await persistSettings(
        {
          ...savedSettings,
          quietHoursStart: quietStart,
          quietHoursEnd: quietEnd,
        },
        savedSettings,
        { showSuccessToast: true },
      );
    } finally {
      setIsSavingQuietHours(false);
    }
  };

  const handleClearQuietHours = async () => {
    setQuietStart("");
    setQuietEnd("");
    setIsSavingQuietHours(true);
    try {
      await persistSettings(
        {
          ...savedSettings,
          quietHoursStart: "",
          quietHoursEnd: "",
        },
        savedSettings,
        { showSuccessToast: true },
      );
    } finally {
      setIsSavingQuietHours(false);
    }
  };

  if (!loaded) {
    return (
      <section className="space-y-2">
        <h2 className="text-[15px] font-bold text-neutral-500 px-1 tracking-tight">{t("title")}</h2>
        <div className="rounded-2xl border border-neutral-200/90 bg-white shadow-2xs px-5 py-4 flex items-center justify-between gap-3">
          <p className="text-[14px] font-medium text-neutral-500">{t("loadError")}</p>
          <button
            type="button"
            disabled={isRetrying}
            onClick={() => void handleRetryLoad()}
            className="shrink-0 rounded-xl !border !border-solid !border-neutral-200 bg-neutral-50 px-3.5 py-2 text-xs font-bold text-neutral-700 hover:bg-neutral-100 disabled:opacity-50 cursor-pointer transition-colors"
          >
            {isRetrying ? tCommon("loading") : tCommon("retry")}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-2">
      <h2 className="text-[15px] font-bold text-neutral-500 px-1 tracking-tight">{t("title")}</h2>
      <div className="rounded-2xl border border-neutral-200/90 bg-white shadow-2xs divide-y divide-neutral-200/80">
        <ChannelToggleRow
          id="notif-push-toggle"
          label={t("push.label")}
          description={t(`push.${pushDescriptionKey(pushStatus, pushOn)}`)}
          checked={pushOn}
          disabled={pushLocked}
          onToggle={(val) => void handleTogglePush(val)}
        />
        <ChannelToggleRow
          id="notif-email-toggle"
          label={t("email.label")}
          description={t("email.description")}
          checked={savedSettings.enableEmail}
          onToggle={(val) => handleToggleChannel("enableEmail", val)}
        />
        <ChannelToggleRow
          id="notif-sms-toggle"
          label={t("sms.label")}
          description={t("sms.description")}
          checked={savedSettings.enableSms}
          onToggle={(val) => handleToggleChannel("enableSms", val)}
        />

        <div className="px-5 py-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[16px] font-bold text-neutral-800 leading-snug truncate">
                {t("quietHours.label")}
              </div>
              <div className="text-[13px] font-medium text-neutral-400 mt-0.5 truncate">
                {t("quietHours.description")}
              </div>
            </div>

            {(quietStart || quietEnd) && (
              <button
                type="button"
                disabled={isSavingQuietHours}
                onClick={() => void handleClearQuietHours()}
                className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                {tCommon("clear")}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <TimeSelectPill
              label={t("quietHours.from")}
              value={quietStart}
              defaultHour="22"
              align="left"
              disabled={isSavingQuietHours}
              onChange={setQuietStart}
            />
            <TimeSelectPill
              label={t("quietHours.to")}
              value={quietEnd}
              defaultHour="07"
              align="right"
              disabled={isSavingQuietHours}
              onChange={setQuietEnd}
            />
          </div>

          {quietHoursDirty && (
            <div className="flex justify-end pt-0.5">
              <button
                type="button"
                disabled={isSavingQuietHours}
                onClick={() => void handleSaveQuietHours()}
                className="h-9 w-full sm:w-auto rounded-xl bg-[var(--color-action)] px-4 text-[13px] font-bold text-white hover:bg-[var(--color-action-hover)] active:scale-98 disabled:opacity-50 cursor-pointer transition-all"
              >
                {isSavingQuietHours ? "Saving..." : "Apply"}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
