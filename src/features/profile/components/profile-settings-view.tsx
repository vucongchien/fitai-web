"use client";

import { User } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { useState } from "react";

import type { NotificationSettings } from "@/features/notification/server/notification-actions";
import { NotificationSettingsSection } from "@/features/notification/ui/notification-settings-section";
import { equipmentLabel } from "@/shared/exercise/taxonomy";
import { LOCALE_SWITCHING_ENABLED } from "@/shared/i18n/config";
import { LocaleSwitcher } from "@/shared/i18n/locale-switcher";
import type { ProfileViewModel } from "@/shared/profile/profile.types";
import { PageHeader } from "@/shared/ui/page-header";

import { ChangePasswordModal } from "./change-password-modal";
import { EditIdentityModal } from "./edit-identity-modal";
import type { ModalType } from "./profile-details-modal";
import { ProfileDetailsModal } from "./profile-details-modal";
import { SettingsRow } from "./settings-row";

interface ProfileSettingsViewProps {
  profile: ProfileViewModel;
  initialNotificationSettings?: NotificationSettings | null;
  isBrandAccount?: boolean;
  onSaveProfile?: (updated: Partial<ProfileViewModel>) => void;
}

/** "72 kg • 180 cm • BMI 22.2"; unset measurements read "Not set" and hide the BMI. */
export function bodySummary(weightKg: number, heightCm: number, bmi: number): string {
  const weight = weightKg > 0 ? `${weightKg} kg` : "Weight not set";
  const height = heightCm > 0 ? `${heightCm} cm` : "Height not set";
  return weightKg > 0 && heightCm > 0 && bmi > 0
    ? `${weight} • ${height} • BMI ${bmi}`
    : `${weight} • ${height}`;
}

export function ProfileSettingsView({
  profile: initialProfile,
  initialNotificationSettings = null,
  isBrandAccount = false,
  onSaveProfile,
}: ProfileSettingsViewProps) {
  const t = useTranslations("settings");
  const [profile, setProfile] = useState<ProfileViewModel>(initialProfile);
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [isIdentityModalOpen, setIsIdentityModalOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (isLoggingOut) {
      return;
    }
    setIsLoggingOut(true);
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
      });
      if (response.ok) {
        window.location.href = "/login";
      } else {
        console.error("Failed to log out");
        setIsLoggingOut(false);
      }
    } catch (error) {
      console.error("Error during logout:", error);
      setIsLoggingOut(false);
    }
  };

  const handleSave = (updated: Partial<ProfileViewModel>) => {
    setProfile((prev) => ({
      ...prev,
      ...updated,
      user: {
        ...prev.user,
        ...updated.user,
      },
      settings: {
        ...prev.settings,
        ...updated.settings,
      },
      injuries: updated.injuries === undefined ? prev.injuries : updated.injuries,
    }));
    onSaveProfile?.(updated);
  };

  const activeInjuriesCount = profile.injuries.filter((i) => !i.isRecovered).length;

  return (
    <div className="min-h-screen bg-white pb-20">
      <PageHeader title={t("title")} fallbackHref="/profile" />

      {/* Main Settings Container */}
      <main className="max-w-[560px] mx-auto px-4 pt-4 space-y-6">
        {/* Group 0: Public Profile */}
        <section className="space-y-2">
          <h2 className="text-[15px] font-bold text-neutral-500 px-1 tracking-tight">
            {t("sections.publicProfile")}
          </h2>
          <div className="rounded-2xl border border-neutral-200/90 bg-white shadow-2xs divide-y divide-neutral-200/80 overflow-hidden">
            <SettingsRow
              label={t("rows.nameAvatar.label")}
              value={profile.user.name || t("rows.nameAvatar.placeholder")}
              icon={
                profile.user.avatarUrl ? (
                  <span className="relative block h-9 w-9 overflow-hidden rounded-full">
                    <Image
                      src={profile.user.avatarUrl}
                      alt={profile.user.name || t("rows.nameAvatar.avatarAlt")}
                      fill
                      sizes="36px"
                      unoptimized
                      className="object-cover"
                    />
                  </span>
                ) : (
                  <User className="h-4 w-4" />
                )
              }
              onClick={() => setIsIdentityModalOpen(true)}
            />
          </div>
        </section>

        {/* Group 1: Training & Health Profile */}
        <section className="space-y-2">
          <h2 className="text-[15px] font-bold text-neutral-500 px-1 tracking-tight">
            {t("sections.trainingHealth")}
          </h2>
          <div className="rounded-2xl border border-neutral-200/90 bg-white shadow-2xs divide-y divide-neutral-200/80 overflow-hidden">
            <SettingsRow
              label={t("rows.personalInfo.label")}
              value={`${profile.user.gender || t("rows.personalInfo.notSpecified")} • ${t("rows.personalInfo.coachSuffix", { style: profile.settings.coachStyle || "Scientific" })}`}
              onClick={() => setActiveModal("PERSONAL_INFO")}
            />
            <SettingsRow
              label={t("rows.bodyMetrics.label")}
              value={bodySummary(
                profile.highlights.currentWeightKg,
                profile.healthMetrics.heightCm,
                profile.healthMetrics.bmi,
              )}
              onClick={() => setActiveModal("BODY_METRICS")}
            />
            <SettingsRow
              label={t("rows.trainingGoals.label")}
              value={`${profile.healthMetrics.goals.join(", ") || t("rows.trainingGoals.defaultGoal")} • ${profile.user.experienceLevel}`}
              onClick={() => setActiveModal("GOALS")}
            />
            <SettingsRow
              label={t("rows.equipment.label")}
              value={
                profile.settings.availableEquipment.map(equipmentLabel).join(", ") ||
                t("rows.equipment.notSet")
              }
              onClick={() => setActiveModal("EQUIPMENT")}
            />
            <SettingsRow
              label={t("rows.injury.label")}
              value={
                activeInjuriesCount > 0
                  ? t("rows.injury.activeCount", { count: activeInjuriesCount })
                  : t("rows.injury.allClear")
              }
              onClick={() => setActiveModal("INJURY_HISTORY")}
            />
          </div>
        </section>

        {/* Group 2: Preferences & Membership */}
        <section className="space-y-2">
          <h2 className="text-[15px] font-bold text-neutral-500 px-1 tracking-tight">
            {t("sections.preferencesMembership")}
          </h2>
          <div className="rounded-2xl border border-neutral-200/90 bg-white shadow-2xs divide-y divide-neutral-200/80 overflow-hidden">
            <SettingsRow
              label={t("rows.membership.label")}
              value={t("rows.membership.value")}
              href="/pricing"
            />
            {isBrandAccount ? (
              <SettingsRow
                label={t("rows.brandDashboard.label")}
                value={t("rows.brandDashboard.value")}
                href="/partner/dashboard"
              />
            ) : (
              <SettingsRow
                label={t("rows.becomeBrandPartner.label")}
                value={t("rows.becomeBrandPartner.value")}
                href="/partner#register"
              />
            )}
          </div>
        </section>

        <NotificationSettingsSection initialSettings={initialNotificationSettings} />

        {LOCALE_SWITCHING_ENABLED && (
          <section className="space-y-2">
            <h2 className="text-[15px] font-bold text-neutral-500 px-1 tracking-tight">
              {t("rows.language.label")}
            </h2>
            <LocaleSwitcher />
          </section>
        )}

        {/* Group 3: Account & Security */}
        <section className="space-y-2">
          <h2 className="text-[15px] font-bold text-neutral-500 px-1 tracking-tight">
            {t("sections.accountSecurity")}
          </h2>
          <div className="rounded-2xl border border-neutral-200/90 bg-white shadow-2xs divide-y divide-neutral-200/80 overflow-hidden">
            <SettingsRow
              label={t("rows.changePassword.label")}
              value={t("rows.changePassword.value")}
              onClick={() => setIsPasswordModalOpen(true)}
            />
          </div>
        </section>

        {/* Group 4: Support & Feedback */}
        <section className="space-y-2">
          <h2 className="text-[15px] font-bold text-neutral-500 px-1 tracking-tight">
            {t("sections.support")}
          </h2>
          <div className="rounded-2xl border border-neutral-200/90 bg-white shadow-2xs divide-y divide-neutral-200/80 overflow-hidden">
            <SettingsRow
              label={t("rows.feedback.label")}
              value={t("rows.feedback.value")}
              onClick={() => setActiveModal("FEEDBACK")}
            />
          </div>
        </section>

        {/* Logout Button */}
        <div className="pt-2">
          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="w-full h-12 rounded-2xl !border-2 !border-solid !border-neutral-200 bg-neutral-100/60 text-[15px] font-bold text-[var(--color-action)] hover:bg-neutral-100 hover:text-[var(--color-action-hover)] active:scale-98 transition-all shadow-none cursor-pointer flex items-center justify-center uppercase tracking-wider disabled:opacity-50"
          >
            {isLoggingOut ? "Logging out..." : "LOG OUT"}
          </button>
        </div>
      </main>

      {/* Modal dialogs */}
      {activeModal && (
        <ProfileDetailsModal
          activeModal={activeModal}
          profile={profile}
          onClose={() => setActiveModal(null)}
          onSaveProfile={handleSave}
        />
      )}

      {isIdentityModalOpen && (
        <EditIdentityModal
          initialName={profile.user.name}
          initialAvatarUrl={profile.user.avatarUrl}
          onClose={() => setIsIdentityModalOpen(false)}
          onSaved={({ name, avatarUrl }) =>
            handleSave({
              user: {
                ...profile.user,
                name,
                avatarUrl,
              },
            })
          }
        />
      )}

      <ChangePasswordModal
        open={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
      />
    </div>
  );
}
