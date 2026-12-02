"use client";

import { HeartPulse } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { buttonVariants } from "@/shared/ui/button";
import { PageTransition } from "@/shared/ui/page-transition";

export function PainStopView() {
  const t = useTranslations("live");

  return (
    <PageTransition className="summary-page">
      <main className="pain-stop">
        <div className="pain-stop__mark" aria-hidden="true">
          <HeartPulse size={30} />
        </div>

        <h1 className="pain-stop__title">{t("painStop.title")}</h1>
        <p className="pain-stop__body">{t("painStop.body")}</p>

        <ul className="pain-stop__care">
          <li>{t("painStop.care1")}</li>
          <li>{t("painStop.care2")}</li>
        </ul>

        <p className="pain-stop__note">{t("painStop.note")}</p>

        <div className="pain-stop__actions">
          <Link className={buttonVariants({ size: "large", variant: "primary" })} href="/home">
            {t("painStop.backToHome")}
          </Link>
        </div>
      </main>
    </PageTransition>
  );
}
