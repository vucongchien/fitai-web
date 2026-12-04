"use client";

import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useId, useState } from "react";

import { Button } from "@/shared/ui/button";
import { FormFeedback, invalidField } from "@/shared/ui/form-feedback";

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
  errorMessage: string | null;
  onSubmit: (
    e: React.FormEvent,
    data: {
      fullName: string;
      password: string;
      avatarFile: File | null;
    },
  ) => void;
}

export function RegisterProfileSubform({
  isPending,
  errorMessage,
  onSubmit,
}: RegisterProfileSubformProps) {
  const t = useTranslations("auth");
  const feedbackId = useId();
  const [passwordVisited, setPasswordVisited] = useState(false);
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);

  const passwordError =
    passwordVisited && password && password.length < 8
      ? t("forgotPassword.passwordMinLength")
      : null;
  const handleSubmit = (e: React.FormEvent) => {
    if (password.length < 8) {
      e.preventDefault();
      setPasswordVisited(true);
      return;
    }
    onSubmit(e, {
      fullName,
      password,
      avatarFile,
    });
  };

  return (
    <form className="auth-step-profile-details" onSubmit={handleSubmit}>
      <FormFeedback id={feedbackId} messages={[passwordError ?? errorMessage]} />
      <AvatarCreator disabled={isPending} name={fullName} onAvatarChange={setAvatarFile} />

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
            onBlur={() => setPasswordVisited(true)}
            {...invalidField(passwordError, feedbackId)}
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
