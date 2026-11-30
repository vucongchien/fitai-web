"use client";

import { ArrowUpRight, Check, Copy } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import type { SponsoredVM } from "../model/social.types";

const DAY_MS = 86_400_000;

/** "Ends in 5 days", "Ends today", or "Offer ended". */
function endsLabel(sponsored: SponsoredVM): string | null {
  if (!sponsored.running) {
    return "Offer ended";
  }
  if (!sponsored.endsAt) {
    return null;
  }
  const days = Math.ceil((new Date(sponsored.endsAt).getTime() - Date.now()) / DAY_MS);
  if (days <= 1) {
    return "Ends today";
  }
  return `Ends in ${days} days`;
}

/** The ad itself: cover, title, description, call to action and promo code. */
export function SponsoredCardBody({
  sponsored,
  onOpen,
}: {
  sponsored: SponsoredVM;
  onOpen?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const ends = endsLabel(sponsored);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(sponsored.promoCode);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="sponsored-card">
      <button
        aria-label={`Open ${sponsored.title}`}
        className="sponsored-card__cover"
        onClick={onOpen}
        type="button"
      >
        <Image
          alt=""
          className="object-cover"
          fill
          sizes="(max-width: 640px) 100vw, 560px"
          src={sponsored.coverImageUrl}
          unoptimized
        />
      </button>
      <div className="sponsored-card__body">
        <h3 className="sponsored-card__title">{sponsored.title}</h3>
        {sponsored.description ? (
          <p className="sponsored-card__description">{sponsored.description}</p>
        ) : null}
        <div className="sponsored-card__actions">
          <a
            className="sponsored-card__cta"
            href={sponsored.ctaUrl}
            rel="noopener noreferrer sponsored"
            target="_blank"
          >
            <span>{sponsored.ctaLabel}</span>
            <ArrowUpRight aria-hidden="true" size={15} />
          </a>
          {sponsored.promoCode ? (
            <button
              aria-label={`Copy code ${sponsored.promoCode}`}
              className="sponsored-card__code"
              onClick={copyCode}
              type="button"
            >
              <span>Code: {sponsored.promoCode}</span>
              {copied ? (
                <Check aria-hidden="true" size={14} />
              ) : (
                <Copy aria-hidden="true" size={14} />
              )}
              {copied ? <span className="sponsored-card__copied">Copied</span> : null}
            </button>
          ) : null}
        </div>
        {ends ? <p className="sponsored-card__ends">{ends}</p> : null}
      </div>
    </div>
  );
}
