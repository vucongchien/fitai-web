"use client";

import { Globe, ImagePlus, Link2, Loader2, Lock, Users, X } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { type ChangeEvent, useId, useRef, useState, useTransition } from "react";

import { UPLOADABLE_IMAGE_ACCEPT, uploadImage } from "@/shared/lib/upload-image";
import { Button } from "@/shared/ui/button";
import { FormFeedback, invalidField } from "@/shared/ui/form-feedback";

import { POST_VISIBILITIES } from "../model/post-visibility";
import type { PostVisibility } from "../model/post-visibility";
import type { FeedItemVM } from "../model/social.types";
import { createImageUploadAction, createPostAction } from "../server/social-actions";

const MAX_POST_IMAGES = 4;
const VISIBILITY_ICONS = { FOLLOWERS_ONLY: Users, PRIVATE: Lock, PUBLIC: Globe } as const;

interface CreatePostModalProps {
  initialCaption?: string;
  isOpen: boolean;
  onClose: () => void;
  onPostCreated: (newItem: FeedItemVM) => void;
  userAvatarUrl?: string;
  userName?: string;
}

export function CreatePostModal({
  initialCaption = "",
  isOpen,
  onClose,
  onPostCreated,
  userAvatarUrl = "",
  userName = "You",
}: CreatePostModalProps) {
  const t = useTranslations("social.createPost");
  const feedbackId = useId();
  const [invalid, setInvalid] = useState<"caption" | "url" | null>(null);
  const [caption, setCaption] = useState(initialCaption);
  const [visibility, setVisibility] = useState<PostVisibility>("PUBLIC");
  const [mediaUrlInput, setMediaUrlInput] = useState("");
  const [showMediaInput, setShowMediaInput] = useState(false);
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [uploadingCount, setUploadingCount] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const visibilityLabels: Record<PostVisibility, string> = {
    FOLLOWERS_ONLY: t("followersOnly"),
    PRIVATE: t("private"),
    PUBLIC: t("public"),
  };
  const VisibilityIcon = VISIBILITY_ICONS[visibility];
  const isUploading = uploadingCount > 0;
  const roomLeft = MAX_POST_IMAGES - mediaUrls.length - uploadingCount;

  const handlePickPhotos = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    setErrorMsg(null);
    setInvalid(null);
    if (files.length > roomLeft) {
      setErrorMsg(`A post can have up to ${MAX_POST_IMAGES} images.`);
    }
    const picked = files.slice(0, Math.max(0, roomLeft));
    setUploadingCount((n) => n + picked.length);
    await Promise.all(
      picked.map(async (file) => {
        const res = await uploadImage(file, createImageUploadAction);
        if (res.ok) {
          setMediaUrls((prev) => [...prev, res.url]);
        } else {
          setErrorMsg(res.error);
        }
        setUploadingCount((n) => n - 1);
      }),
    );
  };

  const handleAddMedia = () => {
    if (!mediaUrlInput.trim()) return;
    if (roomLeft <= 0) {
      setErrorMsg(`A post can have up to ${MAX_POST_IMAGES} images.`);
      return;
    }
    try {
      new URL(mediaUrlInput.trim());
      setMediaUrls((prev) => [...prev, mediaUrlInput.trim()]);
      setMediaUrlInput("");
      setShowMediaInput(false);
      setErrorMsg(null);
      setInvalid(null);
    } catch {
      setInvalid("url");
      setErrorMsg("Please enter a valid image URL");
    }
  };

  const handleRemoveMedia = (index: number) => {
    setMediaUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCreatePost = () => {
    if (!caption.trim() && mediaUrls.length === 0) {
      setInvalid("caption");
      setErrorMsg("Please write something or attach an image.");
      return;
    }

    setErrorMsg(null);
    setInvalid(null);
    startTransition(async () => {
      const res = await createPostAction({
        caption: caption.trim(),
        mediaUrls,
        visibility,
      });

      if (res.success && res.item) {
        onPostCreated(res.item);
        setCaption("");
        setMediaUrls([]);
        onClose();
      } else {
        setErrorMsg(res.message || "Failed to publish post.");
      }
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-post-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 sm:p-6 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg rounded-2xl bg-white border border-neutral-200 shadow-2xl p-6 overflow-hidden text-neutral-900 transition-all scale-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-neutral-100">
          <h2 id="create-post-title" className="text-base font-bold text-neutral-900">
            {t("title")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* User Info Bar */}
        <div className="mt-4 flex items-center gap-3">
          <div className="relative h-10 w-10 overflow-hidden rounded-full ring-1 ring-neutral-200 bg-neutral-100 flex-shrink-0 flex items-center justify-center">
            {userAvatarUrl ? (
              <Image
                src={userAvatarUrl}
                alt={userName}
                fill
                sizes="40px"
                className="object-cover"
              />
            ) : (
              <span className="text-sm font-semibold text-neutral-600">
                {userName.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          <div>
            <span className="text-sm font-semibold text-neutral-900 block leading-tight">
              {userName}
            </span>
            <div className="mt-1 flex items-center gap-1.5">
              <label className="inline-flex items-center gap-1 rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-600 hover:bg-neutral-200 transition-colors">
                <VisibilityIcon aria-hidden size={11} />
                <select
                  aria-label={t("audience")}
                  className="cursor-pointer bg-transparent"
                  onChange={(e) => setVisibility(e.target.value as PostVisibility)}
                  value={visibility}
                >
                  {POST_VISIBILITIES.map((value) => (
                    <option key={value} value={value}>
                      {visibilityLabels[value]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        </div>

        <FormFeedback id={feedbackId} messages={[errorMsg]} />

        {/* Post Text Input */}
        <div className="mt-3.5">
          <textarea
            autoFocus
            rows={4}
            value={caption}
            {...invalidField(invalid === "caption", feedbackId)}
            onChange={(e) => {
              setCaption(e.target.value);
              if (invalid === "caption") {
                setInvalid(null);
                setErrorMsg(null);
              }
            }}
            placeholder={t("placeholder")}
            maxLength={1000}
            className="w-full resize-none border-0 p-1 text-[15px] text-neutral-900 placeholder:text-neutral-400 focus:outline-hidden focus:ring-0"
          />
        </div>

        {/* Media Preview */}
        {(mediaUrls.length > 0 || isUploading) && (
          <div className="mt-2 grid grid-cols-2 gap-2 max-h-48 overflow-y-auto rounded-xl p-1 bg-neutral-50 border border-neutral-100">
            {mediaUrls.map((url, idx) => (
              <div
                key={idx}
                className="relative h-28 w-full rounded-lg overflow-hidden border border-neutral-200 group"
              >
                <Image
                  src={url}
                  alt={`Attachment ${idx + 1}`}
                  fill
                  sizes="200px"
                  className="object-cover"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveMedia(idx)}
                  aria-label={`Remove image ${idx + 1}`}
                  className="absolute top-1.5 right-1.5 rounded-full bg-black/60 p-1 text-white hover:bg-black/80 transition-colors"
                >
                  <X size={13} />
                </button>
              </div>
            ))}
            {Array.from({ length: uploadingCount }, (_, i) => (
              <div
                key={`uploading-${i}`}
                className="flex h-28 w-full items-center justify-center rounded-lg border border-dashed border-neutral-300 text-neutral-500"
              >
                <Loader2 aria-hidden="true" size={18} className="animate-spin" />
                <span className="sr-only">{t("image")}</span>
              </div>
            ))}
          </div>
        )}

        {/* Media URL Input Box */}
        {showMediaInput && (
          <div className="mt-3 flex items-center gap-2">
            <input
              type="url"
              placeholder={t("mediaUrlPlaceholder")}
              value={mediaUrlInput}
              {...invalidField(invalid === "url", feedbackId)}
              onChange={(e) => {
                setMediaUrlInput(e.target.value);
                if (invalid === "url") {
                  setInvalid(null);
                  setErrorMsg(null);
                }
              }}
              className="flex-1 rounded-xl border border-neutral-300 px-3 py-1.5 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-hidden"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddMedia();
                }
              }}
            />
            <Button size="medium" variant="secondary" onClick={handleAddMedia}>
              {t("add")}
            </Button>
          </div>
        )}

        {/* Toolbar & Footer */}
        <div className="mt-4 flex items-center justify-between border-t border-neutral-100 pt-3">
          <div className="flex items-center gap-1 text-neutral-500">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={roomLeft <= 0}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 transition-colors disabled:opacity-50"
            >
              <ImagePlus aria-hidden="true" size={16} className="text-neutral-500" />
              <span>{t("image")}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept={UPLOADABLE_IMAGE_ACCEPT}
              multiple
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={handlePickPhotos}
            />
            <button
              type="button"
              onClick={() => setShowMediaInput((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
            >
              <Link2 aria-hidden="true" size={16} className="text-neutral-500" />
              <span>{t("image")}</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[11px] text-neutral-400">{caption.length}/1000</span>
            <Button
              type="button"
              size="medium"
              variant="primary"
              disabled={isPending || isUploading || (!caption.trim() && mediaUrls.length === 0)}
              onClick={handleCreatePost}
              className="min-w-20"
            >
              {isPending ? (
                <>
                  <Loader2 size={15} className="animate-spin mr-1.5" />
                  {t("posting")}
                </>
              ) : (
                t("post")
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
