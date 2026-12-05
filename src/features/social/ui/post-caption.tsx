import { ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { safeInternalRedirect } from "@/shared/auth/solo-invite-redirect";
import { buttonVariants } from "@/shared/ui/button";

export function PostCaption({
  caption,
  className,
  threadHref,
  onNavigate,
}: {
  caption: string;
  className: string;
  threadHref?: string;
  onNavigate?: () => void;
}) {
  const t = useTranslations("social.feed");
  const content = caption.trimEnd();
  const lastLine = content.lastIndexOf("\n") + 1;
  const invite = safeInternalRedirect(content.slice(lastLine));
  const message = invite ? content.slice(0, lastLine).trimEnd() : caption;

  return (
    <>
      {message &&
        (threadHref ? (
          <Link
            className={`block ${className}`}
            href={threadHref}
            onNavigate={onNavigate}
            prefetch={false}
          >
            {message}
          </Link>
        ) : (
          <p className={className}>{message}</p>
        ))}
      {invite ? (
        <Link
          className={`${buttonVariants({ variant: "secondary" })} mt-3 min-h-12 max-w-full`}
          href={invite}
          prefetch={false}
        >
          {t("joinSoloChallenge")} <ArrowUpRight aria-hidden="true" size={17} />
        </Link>
      ) : null}
    </>
  );
}
