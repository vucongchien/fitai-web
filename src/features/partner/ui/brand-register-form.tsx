"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Loader2,
  LogIn,
  ShieldCheck,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { registerBrandAction } from "@/features/partner/api/partner-brand-service";
import {
  isBrandRegistrationErrorCode,
  registerBrandInputSchema,
  type BrandRegistrationErrorCode,
  type RegisterBrandInput,
  type RegisterBrandRefusal,
} from "@/features/partner/model/brand-registration";
import { PARTNER_APPROVED_HREF } from "@/shared/routing/partner";
import { FormFeedback, invalidField } from "@/shared/ui/form-feedback";
import { toast } from "@/shared/ui/toast";

type ServerFeedback = { code: BrandRegistrationErrorCode } | { message: string };

function revealSuccess(node: HTMLDivElement | null) {
  node?.scrollIntoView?.({ behavior: "smooth", block: "center" });
  node?.focus();
}

export interface BrandRegisterFormProps {
  isAuthenticated: boolean;
  isBrandAccount: boolean;
  userName?: string;
}

export function BrandRegisterForm({
  isAuthenticated,
  isBrandAccount,
  userName,
}: BrandRegisterFormProps) {
  const t = useTranslations("partner.register");
  const tHeader = useTranslations("partner.header");
  const feedbackId = useId();
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<ServerFeedback | null>(null);
  const [submitted, setSubmitted] = useState<{ message?: string } | null>(null);
  const [refusal, setRefusal] = useState<RegisterBrandRefusal | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<RegisterBrandInput>({
    resolver: zodResolver(registerBrandInputSchema),
    defaultValues: {
      brandName: "",
      description: "",
      contactPhone: "",
      address: "",
    },
  });

  const errorText = (message: string | undefined) =>
    isBrandRegistrationErrorCode(message) ? t(`formErrors.${message}`) : message;
  const serverErrorText = (feedback: ServerFeedback | null) => {
    if (!feedback) {
      return null;
    }
    return "code" in feedback ? t(`formErrors.${feedback.code}`) : feedback.message;
  };

  if (isBrandAccount) {
    return (
      <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--color-action-soft)] text-[var(--color-action)] text-xs font-semibold">
          <ShieldCheck className="size-4" />
          {t("active.badge")}
        </div>
        <h3 className="text-xl font-bold text-[var(--color-text)] font-display">
          {userName ? t("active.welcomeNamed", { name: userName }) : t("active.welcome")}
        </h3>
        <p className="text-sm text-[var(--color-text-muted)]">{t("active.description")}</p>
        <Link
          href="/partner/dashboard"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[var(--radius-input)] bg-[var(--color-action)] text-[var(--color-action-contrast)] text-sm font-semibold hover:opacity-90 transition-opacity"
        >
          {t("active.openDashboard")}
          <ArrowRight className="size-4" />
        </Link>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)] text-xs font-semibold">
          <Building2 className="size-4" />
          {t("signedOut.badge")}
        </div>
        <h3 className="text-xl font-bold text-[var(--color-text)] font-display">
          {t("signedOut.title")}
        </h3>
        <p className="text-sm text-[var(--color-text-muted)]">{t("signedOut.description")}</p>
        <Link
          href="/partner/login?next=apply"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[var(--radius-input)] bg-[var(--color-action)] text-[var(--color-action-contrast)] text-sm font-semibold hover:opacity-90 transition-opacity"
        >
          <LogIn className="size-4" />
          {t("signedOut.signIn")}
        </Link>
      </div>
    );
  }

  if (refusal === "pending") {
    return (
      <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 space-y-3">
        <div className="flex items-center gap-2 font-semibold text-[var(--color-text)]">
          <Clock className="size-5 text-[var(--color-action)]" />
          <span>{t("pending.title")}</span>
        </div>
        <p className="text-sm text-[var(--color-text-muted)]">{t("pending.description")}</p>
      </div>
    );
  }

  if (refusal === "already_brand") {
    return (
      <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 space-y-4">
        <div className="flex items-center gap-2 font-semibold text-[var(--color-text)]">
          <ShieldCheck className="size-5 text-[var(--color-action)]" />
          <span>{t("alreadyBrand.title")}</span>
        </div>
        <p className="text-sm text-[var(--color-text-muted)]">{t("alreadyBrand.description")}</p>
        <Link
          href={PARTNER_APPROVED_HREF}
          prefetch={false}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-[var(--radius-input)] bg-[var(--color-action)] text-[var(--color-action-contrast)] text-sm font-semibold hover:opacity-90 transition-opacity"
        >
          {t("alreadyBrand.openDashboard")}
          <ArrowRight className="size-4" />
        </Link>
      </div>
    );
  }

  if (submitted) {
    return (
      <div
        className="rounded-[var(--radius-card)] border-2 border-[var(--color-recovery)] bg-[var(--color-recovery)]/10 p-8 space-y-5 outline-none"
        ref={revealSuccess}
        role="status"
        tabIndex={-1}
      >
        <div className="flex items-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-full bg-[var(--color-recovery)] text-white">
            <CheckCircle2 aria-hidden="true" className="size-7" />
          </div>
          <div>
            <h3 className="text-2xl font-bold font-display text-[var(--color-text)]">
              {t("success.title")}
            </h3>
            <p className="text-sm text-[var(--color-text-muted)]">
              {submitted.message ?? t("success.defaultMessage")}
            </p>
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-semibold text-[var(--color-text)]">{t("success.nextTitle")}</p>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-[var(--color-text-muted)]">
            <li>{t("success.nextReview")}</li>
            <li>{t("success.nextNotify")}</li>
            <li>{t("success.nextOpen")}</li>
          </ol>
        </div>
      </div>
    );
  }

  const onSubmit = (values: RegisterBrandInput) => {
    setServerError(null);
    startTransition(async () => {
      const result = await registerBrandAction(values);
      if (!result.ok) {
        if (result.reason) {
          setRefusal(result.reason);
          return;
        }
        setServerError(result.errorCode ? { code: result.errorCode } : { message: result.error });
        return;
      }
      setSubmitted({ message: result.message });
      toast.success(t("success.toast"));
      reset();
    });
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 md:p-8 space-y-5"
    >
      <div className="space-y-1">
        <h3 className="text-xl font-bold text-[var(--color-text)] font-display">
          {t("form.title")}
        </h3>
        <p className="text-sm text-[var(--color-text-muted)]">
          {t.rich("form.signedInAs", {
            name: userName || tHeader("memberFallback"),
            strong: (chunks) => (
              <span className="font-medium text-[var(--color-text)]">{chunks}</span>
            ),
          })}
        </p>
      </div>

      <FormFeedback
        id={feedbackId}
        messages={[
          serverErrorText(serverError),
          errorText(errors.brandName?.message),
          errorText(errors.contactPhone?.message),
          errorText(errors.address?.message),
          errorText(errors.description?.message),
        ]}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="brandName" className="block text-sm font-medium text-[var(--color-text)]">
            {t("form.brandName")}
          </label>
          <input
            id="brandName"
            type="text"
            placeholder={t("form.brandNamePlaceholder")}
            disabled={isPending}
            {...register("brandName")}
            {...invalidField(errors.brandName?.message, feedbackId)}
            className="w-full rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-action)]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="contactPhone"
            className="block text-sm font-medium text-[var(--color-text)]"
          >
            {t("form.contactPhone")}
          </label>
          <input
            id="contactPhone"
            type="tel"
            placeholder={t("form.contactPhonePlaceholder")}
            disabled={isPending}
            {...register("contactPhone")}
            {...invalidField(errors.contactPhone?.message, feedbackId)}
            className="w-full rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-action)]"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="address" className="block text-sm font-medium text-[var(--color-text)]">
          {t("form.address")}
        </label>
        <input
          id="address"
          type="text"
          placeholder={t("form.addressPlaceholder")}
          disabled={isPending}
          {...register("address")}
          {...invalidField(errors.address?.message, feedbackId)}
          className="w-full rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-action)]"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="description" className="block text-sm font-medium text-[var(--color-text)]">
          {t("form.description")}
        </label>
        <textarea
          id="description"
          rows={4}
          placeholder={t("form.descriptionPlaceholder")}
          disabled={isPending}
          {...register("description")}
          {...invalidField(errors.description?.message, feedbackId)}
          className="w-full rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-action)]"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-[var(--radius-input)] bg-[var(--color-action)] text-[var(--color-action-contrast)] text-sm font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity"
      >
        {isPending ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            {t("form.submitting")}
          </>
        ) : (
          <>
            {t("form.submit")}
            <ArrowRight className="size-4" />
          </>
        )}
      </button>
    </form>
  );
}
