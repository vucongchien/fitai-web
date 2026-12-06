"use client";

import { Plus, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";

interface AdhocToolsRowProps {
  aiLoading: boolean;
  onOpenSearch: () => void;
  onAiRecommend: () => void;
}

export function AdhocToolsRow({ aiLoading, onOpenSearch, onAiRecommend }: AdhocToolsRowProps) {
  const t = useTranslations("live.adhocUi");
  return (
    <div className="adhoc-tools-row">
      <button
        aria-label={t("addMovement")}
        className="ui-button ui-button--secondary ui-button--medium"
        onClick={onOpenSearch}
        type="button"
      >
        <Plus size={16} />
        {t("addMovement")}
      </button>

      <button
        aria-label={t("aiRecommendCustom")}
        className="ai-recommend-button"
        disabled={aiLoading}
        onClick={onAiRecommend}
        type="button"
      >
        <Sparkles size={16} />
        <span>{aiLoading ? "Generating..." : "AI Recommend"}</span>
      </button>
    </div>
  );
}
