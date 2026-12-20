import { useTranslations } from "next-intl";
import Link from "next/link";

import { cn } from "@/shared/lib/cn";
import { FitAiMascotSvg } from "@/shared/ui/fitai-mascot-svg";

const WORDMARK_PREFIX = "FIT";

interface BrandMarkProps {
  className?: string;
  href?: string;
}

export function BrandMark({ className, href = "/home" }: BrandMarkProps) {
  const t = useTranslations("common.brand");
  return (
    <Link
      aria-label={t("homeAria")}
      className={cn("brand-mark cursor-default select-none", className)}
      draggable={false}
      href={href}
      prefetch={href === "/" ? false : null}
    >
      <FitAiMascotSvg className="brand-mark__icon" decorative />
      <span className="brand-mark__wordmark pointer-events-none">
        <span>{WORDMARK_PREFIX}</span>
        <span className="brand-mark__ai">AI</span>
      </span>
    </Link>
  );
}
