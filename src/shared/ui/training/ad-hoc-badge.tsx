import { useTranslations } from "next-intl";

/** Marks a session the athlete added, as opposed to one the coach scheduled. */
export function AdHocBadge() {
  const t = useTranslations("common.adHocSession");
  return (
    <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-800">
      {t("badge")}
    </span>
  );
}
