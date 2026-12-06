"use client";

import { HeartPulse } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { buttonVariants } from "@/shared/ui/button";
import { PageTransition } from "@/shared/ui/page-transition";

export function PainStopView() {
  const t = useTranslations("live.painStopUi");
  return (
    <PageTransition className="summary-page">
      <main className="pain-stop">
        <div className="pain-stop__mark" aria-hidden="true">
          <HeartPulse size={30} />
        </div>

        <h1 className="pain-stop__title">{t("title")}</h1>
        <p className="pain-stop__body">{t("subtitle")}</p>

        <ul className="pain-stop__care">
          <li>{t("tip1")}</li>
          <li>{t("tip2")}</li>
        </ul>

        <p className="pain-stop__note">{t("tip3")}</p>

        <div className="pain-stop__actions">
          <Link className={buttonVariants({ size: "large", variant: "primary" })} href="/home">
            {t("backToHome")}
          </Link>
        </div>
      </main>
    </PageTransition>
  );
}
