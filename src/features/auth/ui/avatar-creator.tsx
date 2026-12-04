"use client";

import { Camera } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { useId, useRef, useState } from "react";

import { generateMultiavatarSvg } from "@/features/auth/model/use-multiavatar";
import { UPLOADABLE_IMAGE_ACCEPT, imageFileProblem } from "@/shared/lib/upload-image";
import { FormFeedback, invalidField } from "@/shared/ui/form-feedback";

interface AvatarCreatorProps {
  name: string;
  /** The photo the athlete picked; it is uploaded once the account exists. */
  onAvatarChange: (file: File) => void;
  disabled?: boolean;
}

export function AvatarCreator({ name, onAvatarChange, disabled = false }: AvatarCreatorProps) {
  const t = useTranslations("auth.avatar");
  const feedbackId = useId();
  const [customImage, setCustomImage] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveSeed = name.trim() || "FitAI-Athlete";
  const currentSvg = generateMultiavatarSvg(effectiveSeed);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) {
      return;
    }
    const reason = imageFileProblem(file);
    setProblem(reason);
    if (reason) {
      return;
    }

    if (customImage) {
      URL.revokeObjectURL(customImage);
    }
    setCustomImage(URL.createObjectURL(file));
    onAvatarChange(file);
  };

  return (
    <div className="avatar-creator">
      <button
        aria-label={t("uploadPhoto")}
        className="avatar-creator__stage validation-group"
        {...invalidField(problem, feedbackId)}
        disabled={disabled}
        onClick={() => fileInputRef.current?.click()}
        title={t("uploadPhoto")}
        type="button"
      >
        <div className="avatar-creator__circle">
          {customImage ? (
            <Image
              alt={t("profilePhotoAlt")}
              className="avatar-creator__custom-img"
              height={88}
              src={customImage}
              unoptimized
              width={88}
            />
          ) : (
            <div
              aria-label={t("profileAvatarLabel")}
              className="avatar-creator__svg-wrap"
              dangerouslySetInnerHTML={{ __html: currentSvg }}
            />
          )}
          <span aria-hidden="true" className="avatar-creator__camera-badge">
            <Camera size={13} />
          </span>
        </div>
      </button>

      <input
        ref={fileInputRef}
        accept={UPLOADABLE_IMAGE_ACCEPT}
        className="sr-only"
        disabled={disabled}
        onChange={handleFileChange}
        type="file"
      />
      <FormFeedback id={feedbackId} messages={[problem]} />
    </div>
  );
}
