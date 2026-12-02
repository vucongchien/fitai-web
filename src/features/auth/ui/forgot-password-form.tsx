"use client";

import { CheckCircle, Eye, EyeOff, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { useForgotPasswordFlow } from "@/features/auth/model/use-forgot-password-flow";
import { useOtpCountdown } from "@/features/auth/model/use-otp-countdown";
import { OtpInputGroup } from "@/features/auth/ui/otp-input-group";
import { Button } from "@/shared/ui/button";

interface ForgotPasswordFormProps {
  onBackToLogin: (prefillIdentifier?: string) => void;
}

export function ForgotPasswordForm({ onBackToLogin }: ForgotPasswordFormProps) {
  const t = useTranslations("auth");
  const {
    step,
    identifier,
    setIdentifier,
    identifierType,
    isIdentifierValid,
    maskedIdentifier,
    emailProviderUrl,
    errorMessage,
    setErrorMessage,
    isPending,
    handleSendOtp,
    handleVerifyOtp,
    handleResetPassword,
    handleResendOtp,
    goToIdentifierStep,
  } = useForgotPasswordFlow();

  const mailTargetUrl =
    emailProviderUrl ||
    (identifierType === "email" && identifier.includes("@")
      ? `https://${identifier.split("@")[1]?.trim()}`
      : null);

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
        errorMessage={errorMessage}
        isPending={isPending}
        onBackToLogin={() => onBackToLogin()}
        onStartOver={goToIdentifierStep}
        onSubmit={handleResetPassword}
        setErrorMessage={setErrorMessage}
      />
    );
  }

  // Step: IDENTIFIER (default)
  return (
    <div className="auth-step-register-verify">
      <div className="login-form-header">
        <h2 id="sign-in-title">{t("forgotPassword.title")}</h2>
      </div>

      {errorMessage && (
        <div className="auth-alert auth-alert--error" role="alert">
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="auth-field">
        <label className="auth-label" htmlFor="forgot-identifier">
          {t("common.emailOrPhone")}
        </label>
        <input
          autoComplete="username"
          className={`auth-input ${identifier && !isIdentifierValid ? "auth-input--invalid" : ""}`}
          disabled={isPending}
          id="forgot-identifier"
          onChange={(e) => {
            setIdentifier(e.target.value);
            setErrorMessage(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && isIdentifierValid) {
              handleSendOtp();
            }
          }}
          placeholder={t("common.emailOrPhonePlaceholder")}
          type="text"
          value={identifier}
        />
        {identifier && !isIdentifierValid && (
          <p className="auth-field-hint auth-field-hint--error">{t("common.invalidIdentifier")}</p>
        )}

        <Button
          className="auth-submit-btn auth-submit-btn--primary"
          disabled={!isIdentifierValid || isPending}
          loading={isPending}
          onClick={handleSendOtp}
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
  errorMessage,
  isPending,
  onBackToLogin,
  onStartOver,
  onSubmit,
  setErrorMessage,
}: {
  errorMessage: string | null;
  isPending: boolean;
  onBackToLogin: () => void;
  onStartOver: () => void;
  onSubmit: (newPassword: string, confirmPassword: string) => Promise<void>;
  setErrorMessage: (msg: string | null) => void;
}) {
  const t = useTranslations("auth");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const confirmRef = useRef<HTMLInputElement>(null);

  const isSessionExpired = errorMessage?.toLowerCase().includes("expired");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(newPassword, confirmPassword);
  };

  return (
    <div className="auth-step-register-verify">
      <div className="login-form-header">
        <h2 id="sign-in-title">{t("forgotPassword.setNewTitle")}</h2>
      </div>

      <p className="auth-step-instruction">{t("forgotPassword.setNewInstruction")}</p>

      {errorMessage && (
        <div className="auth-alert auth-alert--error" role="alert">
          <span>{errorMessage}</span>
          {isSessionExpired && (
            <button
              className="auth-switch-link"
              onClick={onStartOver}
              style={{ marginTop: "0.5rem", display: "block" }}
              type="button"
            >
              {t("forgotPassword.startOver")}
            </button>
          )}
        </div>
      )}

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
              onChange={(e) => {
                setNewPassword(e.target.value);
                setErrorMessage(null);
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
          {newPassword && newPassword.length < 8 && (
            <p className="auth-field-hint auth-field-hint--error">
              {t("forgotPassword.passwordMinLength")}
            </p>
          )}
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
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setErrorMessage(null);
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
          {confirmPassword && newPassword !== confirmPassword && (
            <p className="auth-field-hint auth-field-hint--error">
              {t("forgotPassword.passwordsMismatch")}
            </p>
          )}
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
