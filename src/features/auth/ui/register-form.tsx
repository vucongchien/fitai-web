"use client";

import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import { maskIdentifier } from "@/features/auth/model/auth-validation";
import { useRegisterFlow } from "@/features/auth/model/use-register-flow";
import { OtpInputGroup } from "@/features/auth/ui/otp-input-group";
import { RegisterProfileSubform } from "@/features/auth/ui/register-profile-subform";
import { Button } from "@/shared/ui/button";
import { FormFeedback, invalidField } from "@/shared/ui/form-feedback";

interface RegisterFormProps {
  destination?: string;
  onSwitchToLogin: () => void;
}

export function RegisterForm({ destination, onSwitchToLogin }: RegisterFormProps) {
  const {
    subStep,
    isOtpSent,
    identifier,
    setIdentifier,
    errorMessage,
    clearError,
    isPending,
    isIdentifierValid,
    mailUrl,
    handleSendOtp,
    handleVerifyOtp,
    handleProfileSubmit,
    resetToIdentifier,
  } = useRegisterFlow(destination);

  const t = useTranslations("auth");
  const feedbackId = useId();
  const [identifierVisited, setIdentifierVisited] = useState(false);
  const identifierError =
    identifierVisited && identifier.trim() && !isIdentifierValid
      ? t("common.invalidIdentifier")
      : null;

  const isEmail = identifier.includes("@");
  const emailDomain = isEmail ? identifier.split("@")[1]?.trim() : "";
  const mailTargetUrl = mailUrl || (isEmail && emailDomain ? `https://${emailDomain}` : null);

  function submitIdentifier() {
    setIdentifierVisited(true);
    if (isIdentifierValid) {
      void handleSendOtp();
    }
  }

  return (
    <div className="register-form-container">
      {subStep === "VERIFY_IDENTIFIER" && isOtpSent ? (
        <div className="auth-otp-screen">
          <div className="auth-otp-header">
            <h2 id="sign-in-title">
              {identifier.includes("@") ? t("otp.checkEmail") : t("otp.checkPhone")}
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
                    <span>{maskIdentifier(identifier)}</span>
                  </a>
                ) : (
                  <span className="auth-identifier-badge">
                    <span>{maskIdentifier(identifier)}</span>
                  </span>
                )}
                <button
                  aria-label={t("common.changeIdentifier")}
                  className="auth-inline-change-btn"
                  disabled={isPending}
                  onClick={resetToIdentifier}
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
            onResend={handleSendOtp}
          />

          <div className="auth-otp-footer">
            <button className="auth-switch-link" onClick={resetToIdentifier} type="button">
              {t("register.backToIdentifier")}
            </button>
          </div>
        </div>
      ) : (
        <>
          {subStep === "VERIFY_IDENTIFIER" && (
            <div className="auth-step-register-verify">
              <div className="login-form-header">
                <h2 id="sign-in-title">{t("register.title")}</h2>
              </div>

              <FormFeedback id={feedbackId} messages={[identifierError, errorMessage]} />
              <div className="auth-field">
                <label className="auth-label" htmlFor="register-identifier">
                  {t("common.emailOrPhone")}
                </label>
                <input
                  id="register-identifier"
                  autoComplete="username"
                  className="auth-input"
                  onBlur={() => setIdentifierVisited(true)}
                  {...invalidField(identifierError, feedbackId)}
                  disabled={isPending}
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
                  <span>{t("register.alreadyHaveAccount")}</span>
                  <button className="auth-switch-link" onClick={onSwitchToLogin} type="button">
                    {t("register.loginLink")}
                  </button>
                </div>
              </div>
            </div>
          )}

          {subStep === "PROFILE_DETAILS" && (
            <>
              <div className="login-form-header">
                <h2 id="sign-in-title">{t("register.completeProfileTitle")}</h2>
              </div>
              <RegisterProfileSubform
                isPending={isPending}
                errorMessage={errorMessage}
                onSubmit={handleProfileSubmit}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
