"use client";

import { Pencil } from "lucide-react";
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
    setErrorMessage,
    isPending,
    isIdentifierValid,
    mailUrl,
    handleSendOtp,
    handleVerifyOtp,
    handleProfileSubmit,
    resetToIdentifier,
  } = useRegisterFlow(destination);

  const feedbackId = useId();
  const [identifierVisited, setIdentifierVisited] = useState(false);
  const identifierError =
    identifierVisited && identifier.trim() && !isIdentifierValid
      ? "Please enter a valid email or 10-digit phone number."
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
              {identifier.includes("@") ? "Check your email" : "Check your phone"}
            </h2>
            <p className="auth-step-instruction">Enter the 6-digit code sent to</p>
            <div className="auth-recipient-center">
              <div className="auth-recipient-row">
                {mailTargetUrl ? (
                  <a
                    className="auth-identifier-badge auth-identifier-link"
                    href={mailTargetUrl}
                    rel="noopener noreferrer"
                    target="_blank"
                    title="Open inbox in new tab"
                  >
                    <span>{maskIdentifier(identifier)}</span>
                  </a>
                ) : (
                  <span className="auth-identifier-badge">
                    <span>{maskIdentifier(identifier)}</span>
                  </span>
                )}
                <button
                  aria-label="Change phone or email"
                  className="auth-inline-change-btn"
                  disabled={isPending}
                  onClick={resetToIdentifier}
                  title="Change phone or email"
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
              ← Back to phone / email
            </button>
          </div>
        </div>
      ) : (
        <>
          {subStep === "VERIFY_IDENTIFIER" && (
            <div className="auth-step-register-verify">
              <div className="login-form-header">
                <h2 id="sign-in-title">Create your account</h2>
              </div>

              <FormFeedback id={feedbackId} messages={[identifierError, errorMessage]} />
              <div className="auth-field">
                <label className="auth-label" htmlFor="register-identifier">
                  Email or phone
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
                    setErrorMessage(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      submitIdentifier();
                    }
                  }}
                  placeholder="name@example.com or 09..."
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
                  Send verification code
                </Button>

                <div className="auth-switch-footer">
                  <span>Already have an account?</span>
                  <button className="auth-switch-link" onClick={onSwitchToLogin} type="button">
                    Log in
                  </button>
                </div>
              </div>
            </div>
          )}

          {subStep === "PROFILE_DETAILS" && (
            <>
              <div className="login-form-header">
                <h2 id="sign-in-title">Complete your profile</h2>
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
