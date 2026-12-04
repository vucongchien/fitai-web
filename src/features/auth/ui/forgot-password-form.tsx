"use client";

import { CheckCircle, Eye, EyeOff, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";

import { useForgotPasswordFlow } from "@/features/auth/model/use-forgot-password-flow";
import { useOtpCountdown } from "@/features/auth/model/use-otp-countdown";
import { OtpInputGroup } from "@/features/auth/ui/otp-input-group";
import { Button } from "@/shared/ui/button";
import { FormFeedback, invalidField } from "@/shared/ui/form-feedback";

interface ForgotPasswordFormProps {
  onBackToLogin: (prefillIdentifier?: string) => void;
}

export function ForgotPasswordForm({ onBackToLogin }: ForgotPasswordFormProps) {
  const {
    step,
    identifier,
    setIdentifier,
    identifierType,
    isIdentifierValid,
    maskedIdentifier,
    emailProviderUrl,
    errorMessage,
    isSessionExpired,
    clearError,
    isPending,
    handleSendOtp,
    handleVerifyOtp,
    handleResetPassword,
    handleResendOtp,
    goToIdentifierStep,
  } = useForgotPasswordFlow();

  const t = useTranslations("auth");
  const feedbackId = useId();
  const [identifierVisited, setIdentifierVisited] = useState(false);
  const identifierError =
    identifierVisited && identifier.trim() && !isIdentifierValid
      ? t("common.invalidIdentifier")
      : null;

  const mailTargetUrl =
    emailProviderUrl ||
    (identifierType === "email" && identifier.includes("@")
      ? `https://${identifier.split("@")[1]?.trim()}`
      : null);

  function submitIdentifier() {
    setIdentifierVisited(true);
    if (isIdentifierValid) {
      void handleSendOtp();
    }
  }

  if (step === "SUCCESS") {
    return <SuccessScreen onBackToLogin={() => onBackToLogin(identifier)} />;
  }

  if (step === "VERIFY_OTP") {
    return (
      <div className="auth-otp-screen">
        <div className="auth-otp-header">
          <h2 id="sign-in-title">
            {identifierType === "email" ? t("otp.checkEmail") : t("otp.checkPhone")}
          </h2>
          <p className="auth-step-instruction">{t("otp.instruction")}</p>
          <div className="auth-recipient-center">
            <div className="auth-recipient-row">
              {mailTargetUrl ? (
                <a
                  className="auth-identifier-badge auth-identifier-link"
                  href={mailTargetUrl}
                  rel="noopener noreferrer"
                  target="_blank"
                  title={t("common.openInbox")}
                >
                  <span>{maskedIdentifier}</span>
                </a>
              ) : (
                <span className="auth-identifier-badge">
                  <span>{maskedIdentifier}</span>
                </span>
              )}
              <button
                aria-label={t("common.changeIdentifier")}
                className="auth-inline-change-btn"
                disabled={isPending}
                onClick={goToIdentifierStep}
                title={t("common.changeIdentifier")}
                type="button"
              >
                <Pencil aria-hidden="true" size={13} />
              </button>
            </div>
          </div>
        </div>

        <OtpInputGroup
          disabled={isPending}
          errorMessage={errorMessage}
          expiresInSeconds={60}
          onComplete={handleVerifyOtp}
          onResend={handleResendOtp}
        />

        <div className="auth-otp-footer">
          <button className="auth-switch-link" onClick={() => onBackToLogin()} type="button">
            {t("common.backToLogin")}
          </button>
        </div>
      </div>
    );
  }

  if (step === "NEW_PASSWORD") {
    return (
      <NewPasswordStep
        clearError={clearError}
        errorMessage={errorMessage}
        isPending={isPending}
        isSessionExpired={isSessionExpired}
        onBackToLogin={() => onBackToLogin()}
        onStartOver={goToIdentifierStep}
        onSubmit={handleResetPassword}
      />
    );
  }

  // Step: IDENTIFIER (default)
  return (
    <div className="auth-step-register-verify">
      <div className="login-form-header">
        <h2 id="sign-in-title">{t("forgotPassword.title")}</h2>
      </div>

      <FormFeedback id={feedbackId} messages={[identifierError, errorMessage]} />
      <div className="auth-field">
        <label className="auth-label" htmlFor="forgot-identifier">
          {t("common.emailOrPhone")}
        </label>
        <input
          autoComplete="username"
          className="auth-input"
          onBlur={() => setIdentifierVisited(true)}
          {...invalidField(identifierError, feedbackId)}
          disabled={isPending}
          id="forgot-identifier"
          onChange={(e) => {
            setIdentifier(e.target.value);
            clearError();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              submitIdentifier();
            }
          }}
          placeholder={t("common.emailOrPhonePlaceholder")}
          type="text"
          value={identifier}
        />

        <Button
          className="auth-submit-btn auth-submit-btn--primary"
          disabled={!identifier.trim() || isPending}
          loading={isPending}
          onClick={submitIdentifier}
          size="large"
          type="button"
        >
          {t("common.sendVerificationCode")}
        </Button>

        <div className="auth-switch-footer">
          <button className="auth-switch-link" onClick={() => onBackToLogin()} type="button">
            {t("common.backToLogin")}
          </button>
        </div>
      </div>
    </div>
  );
}

// --- Sub-components ---

function NewPasswordStep({
  clearError,
  errorMessage,
  isPending,
  isSessionExpired,
  onBackToLogin,
  onStartOver,
  onSubmit,
}: {
  clearError: () => void;
  errorMessage: string | null;
  isPending: boolean;
  isSessionExpired: boolean;
  onBackToLogin: () => void;
  onStartOver: () => void;
  onSubmit: (newPassword: string, confirmPassword: string) => Promise<void>;
}) {
  const t = useTranslations("auth");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const confirmRef = useRef<HTMLInputElement>(null);
  const feedbackId = useId();
  const [passwordVisited, setPasswordVisited] = useState(false);
  const [confirmationVisited, setConfirmationVisited] = useState(false);
  const passwordError =
    passwordVisited && newPassword && newPassword.length < 8
      ? t("forgotPassword.passwordMinLength")
      : null;
  const confirmationError =
    confirmationVisited && confirmPassword && newPassword !== confirmPassword
      ? t("forgotPassword.passwordsMismatch")
      : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordVisited(true);
    setConfirmationVisited(true);
    if (newPassword === confirmPassword) {
      void onSubmit(newPassword, confirmPassword);
    }
  };

  return (
    <div className="auth-step-register-verify">
      <div className="login-form-header">
        <h2 id="sign-in-title">{t("forgotPassword.setNewTitle")}</h2>
      </div>

      <p className="auth-step-instruction">{t("forgotPassword.setNewInstruction")}</p>

      <FormFeedback id={feedbackId} messages={[passwordError, confirmationError, errorMessage]} />
      {isSessionExpired ? (
        <button className="auth-switch-link" onClick={onStartOver} type="button">
          {t("forgotPassword.startOver")}
        </button>
      ) : null}

      <form className="auth-form-body" onSubmit={handleSubmit}>
        <div className="auth-field">
          <label className="auth-label" htmlFor="new-password">
            {t("forgotPassword.newPassword")}
          </label>
          <div className="auth-input-wrapper">
            <input
              autoComplete="new-password"
              className="auth-input"
              disabled={isPending}
              id="new-password"
              onBlur={() => setPasswordVisited(true)}
              {...invalidField(passwordError, feedbackId)}
              onChange={(e) => {
                setNewPassword(e.target.value);
                clearError();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  confirmRef.current?.focus();
                }
              }}
              placeholder="••••••••"
              type={showNew ? "text" : "password"}
              value={newPassword}
            />
            <button
              aria-label={showNew ? t("common.hidePassword") : t("common.showPassword")}
              className="auth-input-adornment"
              onClick={() => setShowNew(!showNew)}
              type="button"
            >
              {showNew ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <div className="auth-field">
          <label className="auth-label" htmlFor="confirm-password">
            {t("forgotPassword.confirmPassword")}
          </label>
          <div className="auth-input-wrapper">
            <input
              ref={confirmRef}
              autoComplete="new-password"
              className="auth-input"
              disabled={isPending}
              id="confirm-password"
              onBlur={() => setConfirmationVisited(true)}
              {...invalidField(confirmationError, feedbackId)}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                clearError();
              }}
              placeholder="••••••••"
              type={showConfirm ? "text" : "password"}
              value={confirmPassword}
            />
            <button
              aria-label={showConfirm ? t("common.hidePassword") : t("common.showPassword")}
              className="auth-input-adornment"
              onClick={() => setShowConfirm(!showConfirm)}
              type="button"
            >
              {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <div className="auth-submit-wrapper">
          <Button
            className="auth-submit-btn auth-submit-btn--primary"
            disabled={isPending || newPassword.length < 8 || !confirmPassword}
            loading={isPending}
            size="large"
            type="submit"
          >
            {t("forgotPassword.submit")}
          </Button>
        </div>

        <div className="auth-switch-footer">
          <button className="auth-switch-link" onClick={onBackToLogin} type="button">
            {t("common.backToLogin")}
          </button>
        </div>
      </form>
    </div>
  );
}

function SuccessScreen({ onBackToLogin }: { onBackToLogin: () => void }) {
  const t = useTranslations("auth");
  const { remainingSeconds } = useOtpCountdown(3);
  const redirectTriggeredRef = useRef(false);

  if (remainingSeconds === 0 && !redirectTriggeredRef.current) {
    redirectTriggeredRef.current = true;
    queueMicrotask(() => {
      onBackToLogin();
    });
  }

  return (
    <div className="auth-success-screen">
      <div className="auth-success-icon">
        <CheckCircle size={48} strokeWidth={1.5} />
      </div>
      <h2 id="sign-in-title">{t("forgotPassword.successTitle")}</h2>
      <p className="auth-step-instruction">{t("forgotPassword.successInstruction")}</p>
      <p className="auth-success-countdown">
        {t.rich("forgotPassword.redirectCountdown", {
          seconds: remainingSeconds,
          strong: (chunks) => <strong>{chunks}</strong>,
        })}
      </p>
      <button className="auth-switch-link" onClick={onBackToLogin} type="button">
        {t("forgotPassword.backToLoginNow")}
      </button>
    </div>
  );
}
