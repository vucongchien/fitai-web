import { useTranslations } from "next-intl";

import { cn } from "@/shared/lib/cn";

interface TripleLaneProps {
  active?: "plan" | "move" | "recover" | "all";
  className?: string;
  compact?: boolean;
  labelled?: boolean;
  morph?: boolean;
}

export function TripleLane({
  active = "all",
  className,
  compact = false,
  labelled = false,
}: TripleLaneProps) {
  const t = useTranslations("common.tripleLane");
  return (
    <div
      aria-label={labelled ? t("ariaLabel") : undefined}
      aria-hidden={labelled ? undefined : true}
      className={cn("triple-lane", compact && "triple-lane--compact", className)}
      data-active={active}
      data-slot="triple-lane"
      role={labelled ? "img" : undefined}
    >
      <span
        className={cn(
          "triple-lane__row triple-lane__row--plan",
          !labelled && "triple-lane__row--plain",
        )}
      >
        {labelled ? <span className="triple-lane__label">{t("plan")}</span> : null}
        <span className="triple-lane__track" />
      </span>
      <span
        className={cn(
          "triple-lane__row triple-lane__row--move",
          !labelled && "triple-lane__row--plain",
        )}
      >
        {labelled ? <span className="triple-lane__label">{t("move")}</span> : null}
        <span className="triple-lane__track" />
      </span>
      <span
        className={cn(
          "triple-lane__row triple-lane__row--recover",
          !labelled && "triple-lane__row--plain",
        )}
      >
        {labelled ? <span className="triple-lane__label">{t("recover")}</span> : null}
        <span className="triple-lane__track" />
      </span>
      <span className="triple-lane__join" />
      <span className="triple-lane__marker" />
    </div>
  );
}
