"use client";

import { Camera, Loader2, RotateCcw, User, X } from "lucide-react";
import Image from "next/image";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";

import {
  createProfileImageUploadServerAction,
  updateIdentityServerAction,
} from "../server/profile-actions";

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const SUBMIT_LABELS = {
  idle: "Save Changes",
  uploading: "Uploading photo...",
  saving: "Saving...",
} as const;

function revokePreview(url: string | null) {
  if (url && url.startsWith("blob:")) {
    URL.revokeObjectURL(url);
  }
}

interface EditIdentityModalProps {
  initialName: string;
  initialAvatarUrl: string;
  onClose: () => void;
  onSaved: (updated: { name: string; avatarUrl: string }) => void;
}

export function EditIdentityModal({
  initialName,
  initialAvatarUrl,
  onClose,
  onSaved,
}: EditIdentityModalProps) {
  const [fullName, setFullName] = useState(initialName);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "saving">("idle");
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isBusy = status !== "idle";
  const trimmedName = fullName.trim();
  const hasNameChange = trimmedName !== initialName.trim();
  const hasAvatarChange = pendingFile !== null;
  const canSubmit = !isBusy && trimmedName.length > 0 && (hasNameChange || hasAvatarChange);

  const displayAvatarUrl = previewUrl || initialAvatarUrl;

  const handleClose = () => {
    if (isBusy) {
      return;
    }
    revokePreview(previewUrl);
    onClose();
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) {
      return;
    }

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setError("Please select a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setError("Image size must be 5 MB or smaller.");
      return;
    }

    revokePreview(previewUrl);
    setPendingFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleClearPendingPhoto = () => {
    if (isBusy) {
      return;
    }
    revokePreview(previewUrl);
    setPendingFile(null);
    setPreviewUrl(null);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!trimmedName) {
      setError("Display name is required.");
      return;
    }
    if (!hasNameChange && !hasAvatarChange) {
      return;
    }

    try {
      let nextAvatarUrl: string | undefined = undefined;

      if (pendingFile) {
        setStatus("uploading");
        const presigned = await createProfileImageUploadServerAction({
          fileName: pendingFile.name,
          contentType: pendingFile.type,
        });

        if (!presigned.success || !presigned.uploadUrl || !presigned.publicUrl) {
          setError(presigned.message || "Failed to initialize avatar upload.");
          setStatus("idle");
          return;
        }

        const uploadResponse = await fetch(presigned.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": pendingFile.type },
          body: pendingFile,
        });

        if (!uploadResponse.ok) {
          setError("Failed to upload avatar image. Please try again.");
          setStatus("idle");
          return;
        }

        nextAvatarUrl = presigned.publicUrl;
      }

      setStatus("saving");
      const result = await updateIdentityServerAction({
        ...(hasNameChange ? { fullName: trimmedName } : {}),
        ...(nextAvatarUrl ? { avatarUrl: nextAvatarUrl } : {}),
      });

      if (!result.success) {
        setError(result.message || "Failed to update profile identity.");
        setStatus("idle");
        return;
      }

      revokePreview(previewUrl);
      onSaved({
        name: result.fullName || trimmedName,
        avatarUrl: result.avatarUrl || nextAvatarUrl || initialAvatarUrl,
      });
      onClose();
    } catch {
      setError("Failed to update profile identity. Please try again.");
      setStatus("idle");
    }
  };

  const submitLabel = SUBMIT_LABELS[status];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-identity-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between pb-4 border-b border-neutral-100">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-[var(--color-action)]" />
            <h3 id="edit-identity-title" className="text-[16px] font-bold text-neutral-900">
              Name &amp; Avatar
            </h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isBusy}
            aria-label="Close modal"
            className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 cursor-pointer disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700"
            >
              {error}
            </div>
          )}

          {/* Avatar Picker */}
          <div className="flex flex-col items-center gap-2.5">
            <div className="relative">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isBusy}
                aria-label="Change avatar photo"
                className="group relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-neutral-200 bg-neutral-100 transition-colors hover:border-[var(--color-action)] cursor-pointer disabled:opacity-60"
              >
                {displayAvatarUrl ? (
                  <Image
                    src={displayAvatarUrl}
                    alt={trimmedName || "User avatar"}
                    fill
                    sizes="96px"
                    unoptimized
                    className="object-cover"
                  />
                ) : (
                  <User className="h-10 w-10 text-neutral-400" />
                )}
                <span className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity group-hover:opacity-100">
                  <Camera className="h-5 w-5 text-white" />
                </span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isBusy}
                aria-label="Upload new photo"
                className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[var(--color-action)] text-white shadow-xs hover:bg-[var(--color-action-hover)] cursor-pointer disabled:opacity-60"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isBusy}
                className="text-[13px] font-semibold text-[var(--color-action)] hover:text-[var(--color-action-hover)] cursor-pointer disabled:opacity-50"
              >
                Choose Photo
              </button>
              {pendingFile && (
                <button
                  type="button"
                  onClick={handleClearPendingPhoto}
                  disabled={isBusy}
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-neutral-500 hover:text-neutral-700 cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>
            <p className="text-[12px] text-neutral-400">JPEG, PNG, or WebP up to 5 MB</p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              disabled={isBusy}
              className="sr-only"
              data-testid="avatar-file-input"
            />
          </div>

          {/* Display Name */}
          <div className="space-y-1.5">
            <label
              htmlFor="identity-full-name"
              className="block text-[13px] font-semibold text-neutral-700"
            >
              Display Name
            </label>
            <input
              id="identity-full-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              disabled={isBusy}
              maxLength={100}
              placeholder="Enter your display name"
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50/50 px-3 py-2.5 text-[14px] text-neutral-900 outline-none focus:border-[var(--color-action)] focus:bg-white disabled:opacity-60"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={isBusy}
              className="h-10 rounded-xl border border-neutral-200 px-4 text-[13px] font-semibold text-neutral-600 hover:bg-neutral-50 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[var(--color-action)] px-5 text-[13px] font-bold text-white hover:bg-[var(--color-action-hover)] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isBusy && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
