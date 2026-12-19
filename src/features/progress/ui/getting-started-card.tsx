import { CheckCircle2, Circle } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

interface GettingStartedCardProps {
  hasWorkout: boolean;
  hasBodyFat: boolean;
  hasPhoto: boolean;
  onOpenLogModal: () => void;
}

/** Replaces the wall of zeros a new member sees with the few steps that fill this page. */
export function GettingStartedCard({
  hasWorkout,
  hasBodyFat,
  hasPhoto,
  onOpenLogModal,
}: GettingStartedCardProps) {
  const t = useTranslations("profile.progress.gettingStarted");
  if (hasWorkout && hasBodyFat && hasPhoto) {
    return null;
  }

  const steps = [
    {
      id: "workout",
      done: hasWorkout,
      label: t("workout"),
      cta: t("workoutCta"),
      href: "/roadmap",
    },
    { id: "bodyFat", done: hasBodyFat, label: t("bodyFat"), cta: t("logCta") },
    { id: "photo", done: hasPhoto, label: t("photo"), cta: t("logCta") },
  ];

  return (
    <section
      aria-label={t("title")}
      className="rounded-2xl bg-[var(--color-action-soft)] p-4 sm:p-5 space-y-3"
    >
      <div>
        <h2 className="font-display text-base sm:text-lg font-bold text-[var(--color-text)]">
          {t("title")}
        </h2>
        <p className="text-xs text-neutral-600">{t("subtitle")}</p>
      </div>

      <ol className="space-y-2">
        {steps.map((step) => (
          <li
            key={step.id}
            className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2.5"
          >
            <span className="flex min-w-0 items-center gap-2 text-sm">
              {step.done ? (
                <CheckCircle2
                  aria-label={t("doneAria")}
                  className="shrink-0 text-[var(--color-recovery-strong)]"
                  size={18}
                />
              ) : (
                <Circle aria-hidden="true" className="shrink-0 text-neutral-300" size={18} />
              )}
              <span
                className={
                  step.done
                    ? "text-neutral-400 line-through"
                    : "font-medium text-[var(--color-text)]"
                }
              >
                {step.label}
              </span>
            </span>

            {step.done ? null : step.href ? (
              <Link
                href={step.href}
                className="shrink-0 text-xs font-semibold text-[var(--color-action)] hover:underline"
              >
                {step.cta}
              </Link>
            ) : (
              <button
                type="button"
                onClick={onOpenLogModal}
                className="shrink-0 text-xs font-semibold text-[var(--color-action)] hover:underline cursor-pointer"
              >
                {step.cta}
              </button>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
