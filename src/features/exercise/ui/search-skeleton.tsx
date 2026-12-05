"use client";

import { ArrowLeft, Search, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

const PLACEHOLDER_CARDS = Array.from({ length: 6 }, (_, index) => index);

/** Static stand-in while results load: the same header, with card placeholders. */
export function SearchSkeleton() {
  const t = useTranslations("common.exerciseSearch");
  const tCommon = useTranslations("common");

  return (
    <div aria-busy="true" className="focused-page search-focus">
      <header className="focused-header search-header">
        <Link aria-label={tCommon("back")} className="focused-header__back" href="/home">
          <ArrowLeft aria-hidden="true" size={20} />
        </Link>
        <label className="search-field">
          <Search aria-hidden="true" size={18} strokeWidth={2} />
          <input
            aria-label={t("title")}
            disabled
            placeholder={t("placeholder")}
            type="search"
          />
        </label>
        <span aria-hidden="true" className="icon-button">
          <SlidersHorizontal size={18} strokeWidth={2} />
        </span>
      </header>
      <main className="focused-main">
        <div className="search-meta">
          <span>{t("loadingMovements")}</span>
        </div>
        <ol className="ex-grid">
          {PLACEHOLDER_CARDS.map((key) => (
            <li key={key}>
              <div className="skeleton-box h-56 w-full rounded-[14px] bg-[var(--color-surface-subtle)]" />
            </li>
          ))}
        </ol>
      </main>
    </div>
  );
}
