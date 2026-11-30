"use client";

import { ArrowRight, Sparkles } from "lucide-react";
import Link from "next/link";

import { completeProfileHref, formatMissingFields } from "@/features/profile/model/missing-fields";
import { NAV_FORWARD } from "@/shared/ui/transition-types";

interface ProfileCompletionBannerProps {
  /** Profile field codes a daily menu still needs. */
  missingForMenu: string[];
}

/** Says what the daily menu still needs; hidden once it needs nothing. */
export function ProfileCompletionBanner({ missingForMenu }: ProfileCompletionBannerProps) {
  if (missingForMenu.length === 0) {
    return null;
  }

  return (
    <div className="profile-completion-banner">
      <div className="profile-completion-banner__content">
        <div className="profile-completion-banner__icon-wrap">
          <Sparkles size={18} />
        </div>

        <div className="profile-completion-banner__info">
          <div className="profile-completion-banner__header">
            <h3>Get your daily menu</h3>
          </div>
          <p>Add {formatMissingFields(missingForMenu)} so FITAI can work out your calories.</p>
        </div>
      </div>

      <Link
        aria-label="Complete your profile for a daily menu"
        className="profile-completion-banner__cta"
        href={completeProfileHref("/home")}
        transitionTypes={NAV_FORWARD}
      >
        <span>Complete profile</span>
        <ArrowRight size={14} />
      </Link>
    </div>
  );
}
