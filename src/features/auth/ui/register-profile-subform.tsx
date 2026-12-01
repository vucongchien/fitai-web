"use client";

import { Eye, EyeOff } from "lucide-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/shared/ui/button";

const AvatarCreator = dynamic(
  () => import("@/features/auth/ui/avatar-creator").then((mod) => mod.AvatarCreator),
  {
    ssr: false,
    loading: () => (
      <div aria-busy="true" className="avatar-creator avatar-creator--loading">
        <div className="avatar-creator__stage">
          <div className="avatar-creator__circle" />
        </div>
      </div>
    ),
  },
);

interface RegisterProfileSubformProps {
  isPending: boolean;
  onSubmit: (
    e: React.FormEvent,
    data: {
      fullName: string;
      password: string;
      avatarUrl: string;
    },
  ) => void;
}

export function RegisterProfileSubform({ isPending, onSubmit }: RegisterProfileSubformProps) {
  const t = useTranslations("auth");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    onSubmit(e, {
      fullName,
      password,
      avatarUrl,
    });
  };

  return (
    <form className="auth-step-profile-details" onSubmit={handleSubmit}>
      <AvatarCreator disabled={isPending} name={fullName} onAvatarChange={setAvatarUrl} />

      <div className="auth-field">
        <label className="auth-label" htmlFor="register-fullname">
          {t("register.fullName")}
        </label>
        <input
          id="register-fullname"
          autoComplete="name"
          className="auth-input"
          disabled={isPending}
          onChange={(e) => setFullName(e.target.value)}
          placeholder={t("register.fullNamePlaceholder")}
          type="text"
          value={fullName}
        />
      </div>

      <div className="auth-field">
        <label className="auth-label" htmlFor="register-password">
          {t("common.password")}
        </label>
        <div className="auth-input-wrapper">
          <input
            id="register-password"
            autoComplete="new-password"
            className="auth-input"
            disabled={isPending}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t("register.passwordPlaceholder")}
            type={showPassword ? "text" : "password"}
            value={password}
          />
          <button
            aria-label={showPassword ? t("common.hidePassword") : t("common.showPassword")}
            className="auth-input-adornment"
            onClick={() => setShowPassword(!showPassword)}
            type="button"
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>

      <Button
        className="auth-submit-btn auth-submit-btn--primary"
        disabled={!fullName.trim() || !password || isPending}
        loading={isPending}
        size="large"
        type="submit"
      >
        {t("register.completeRegistration")}
      </Button>
    </form>
  );
}
