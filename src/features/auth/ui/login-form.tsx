"use client";

import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";

import { useLoginFlow } from "@/features/auth/model/use-login-flow";
import { FacebookMark, GoogleMark } from "@/features/auth/ui/provider-marks";

interface LoginFormProps {
  defaultIdentifier?: string;
  destination?: string;
  onForgotPassword?: () => void;
  onSwitchToRegister: () => void;
}

export function LoginForm({
  defaultIdentifier = "",
  destination,
  onForgotPassword,
  onSwitchToRegister,
}: LoginFormProps) {
  const t = useTranslations("auth");
  const {
    identifier,
    setIdentifier,
    password,
    setPassword,
    showPassword,
    setShowPassword,
    errorMessage,
    setErrorMessage,
    isPending,
    handlePasswordSubmit,
    handleGoogleLogin,
    handleFacebookLogin,
  } = useLoginFlow(defaultIdentifier, destination);

  const isDev = process.env.NODE_ENV === "development";

  return (
    <div className="login-form-container">
      <div className="login-form-header">
        <h2 id="sign-in-title">{t("login.title")}</h2>
      </div>

      {errorMessage ? (
        <div className="auth-alert auth-alert--error" role="alert">
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <div className="auth-social-stack">
        <button
          className="auth-provider-btn"
          disabled={isPending}
          id="login-google"
          onClick={handleGoogleLogin}
          type="button"
        >
          <span aria-hidden="true" className="auth-provider-icon">
            <GoogleMark />
          </span>
          <span>{t("common.continueWithGoogle")}</span>
        </button>

        <button
          className="auth-provider-btn"
          disabled={isPending}
          id="login-facebook"
          onClick={handleFacebookLogin}
          type="button"
        >
          <span aria-hidden="true" className="auth-provider-icon">
            <FacebookMark />
          </span>
          <span>{t("common.continueWithFacebook")}</span>
        </button>
      </div>

      <div className="auth-divider">
        <span className="auth-divider__line" />
        <span className="auth-divider__text">{t("common.or")}</span>
        <span className="auth-divider__line" />
      </div>

      <form className="auth-form-body" onSubmit={handlePasswordSubmit}>
        <div className="auth-field">
          <label className="auth-label" htmlFor="login-identifier">
            {t("common.emailOrPhone")}
          </label>
          <input
            autoComplete="username"
            className="auth-input"
            disabled={isPending}
            id="login-identifier"
            name="identifier"
            onChange={(e) => {
              setIdentifier(e.target.value);
              setErrorMessage(null);
            }}
            placeholder={t("common.emailOrPhonePlaceholder")}
            type="text"
            value={identifier}
          />
        </div>

        <div className="auth-field">
          <div className="auth-label-row">
            <label className="auth-label" htmlFor="login-password">
              {t("common.password")}
            </label>
            <button className="auth-forgot-link" onClick={onForgotPassword} type="button">
              {t("login.forgotPassword")}
            </button>
          </div>
          <div className="auth-input-wrapper">
            <input
              autoComplete="current-password"
              className="auth-input"
              disabled={isPending}
              id="login-password"
              name="password"
              onChange={(e) => {
                setPassword(e.target.value);
                setErrorMessage(null);
              }}
              placeholder="••••••••"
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

        <div className="auth-submit-wrapper">
          <button
            className="auth-submit-btn auth-submit-btn--primary"
            disabled={isPending}
            type="submit"
          >
            {isPending ? t("login.submitting") : t("login.submit")}
          </button>
        </div>

        <div className="auth-switch-footer">
          <span>{t("login.noAccount")}</span>
          <button className="auth-switch-link" onClick={onSwitchToRegister} type="button">
            {t("login.createAccountLink")}
          </button>
        </div>

        {isDev && (
          <div className="auth-dev-strip">
            <span className="auth-dev-label">{t("dev.bypassLabel")}</span>
            <button
              className="auth-dev-chip"
              onClick={() => window.location.assign("/api/auth/dev-login?target=new")}
              type="button"
            >
              {t("dev.newUserOnboarding")}
            </button>
            <button
              className="auth-dev-chip"
              onClick={() => window.location.assign("/api/auth/dev-login?target=existing")}
              type="button"
            >
              {t("dev.existingUserHome")}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
