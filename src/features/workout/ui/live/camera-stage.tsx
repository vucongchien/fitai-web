"use client";

import { ArrowLeftRight, CameraOff, RefreshCw, Upload, Video, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";

import type { Pose } from "@/features/workout/domain/pose-metrics";
import type { CameraState } from "@/features/workout/model/use-camera-stream";
import { PoseOverlay } from "@/features/workout/ui/live/pose-overlay";

export function CameraStage({
  activeErrors,
  alert,
  children,
  customVideoSrc,
  isCustomVideo,
  mirrored = false,
  onClearCustomVideo,
  onFlip,
  onUploadVideo,
  pose,
  state,
  videoRef,
}: {
  videoRef: RefObject<HTMLVideoElement | null>;
  state: CameraState;
  pose: Pose | null;
  activeErrors?: string[];
  alert?: boolean;
  mirrored?: boolean;
  isCustomVideo?: boolean;
  customVideoSrc?: string | null;
  onFlip?: () => void;
  onUploadVideo?: (file: File) => void;
  onClearCustomVideo?: () => void;
  onOpenRuleModal?: () => void;
  children?: ReactNode;
}) {
  const t = useTranslations("live");
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    height: 0,
    width: 0,
  });
  const [prevMirroredProp, setPrevMirroredProp] = useState(mirrored);
  const [isMirrored, setIsMirrored] = useState(mirrored);

  // Sync internal mirrored state if prop changes
  if (mirrored !== prevMirroredProp) {
    setPrevMirroredProp(mirrored);
    setIsMirrored(mirrored);
  }

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeMirrored = isCustomVideo ? false : isMirrored;

  const safePlay = useCallback((video: HTMLVideoElement) => {
    try {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === "function") {
        void playPromise.catch(() => {});
      }
    } catch {
      // Ignore synchronous play errors
    }
  }, []);

  const handleLoadedMetadata = useCallback(
    (e: React.SyntheticEvent<HTMLVideoElement>) => {
      const video = e.currentTarget;
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        setDimensions({ height: video.videoHeight, width: video.videoWidth });
      }
      safePlay(video);
    },
    [safePlay],
  );

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file && onUploadVideo) {
        onUploadVideo(file);
      }
    },
    [onUploadVideo],
  );

  const videoMountRef = useRef<HTMLVideoElement | null>(null);

  const syncDimensions = useCallback(() => {
    const video = videoMountRef.current;
    if (!video) return;
    if (video.videoWidth > 0 && video.videoHeight > 0) {
      setDimensions((prev) =>
        prev.width === video.videoWidth && prev.height === video.videoHeight
          ? prev
          : { height: video.videoHeight, width: video.videoWidth },
      );
    }
  }, []);

  const handleVideoRef = useCallback(
    (video: HTMLVideoElement | null) => {
      videoMountRef.current = video;
      if (videoRef && "current" in videoRef) {
        (videoRef as React.MutableRefObject<HTMLVideoElement | null>).current = video;
      }
      if (video) {
        syncDimensions();
      }
    },
    [syncDimensions, videoRef],
  );

  return (
    <div
      className="camera-stage relative flex flex-col items-center justify-center w-full h-full min-h-[360px] md:min-h-[480px] rounded-2xl bg-black shadow-xl overflow-hidden"
      data-state={state}
    >
      <video
        autoPlay
        className="camera-stage__video absolute inset-0 w-full h-full object-contain rounded-2xl"
        data-mirrored={activeMirrored ? "true" : undefined}
        loop
        muted
        onCanPlay={handleLoadedMetadata}
        onLoadedMetadata={handleLoadedMetadata}
        onPlaying={syncDimensions}
        onResize={syncDimensions}
        playsInline
        ref={handleVideoRef}
        src={customVideoSrc || undefined}
        style={{ transform: activeMirrored ? "scaleX(-1)" : "none" }}
      />

      <PoseOverlay
        activeErrors={activeErrors}
        alert={alert}
        mirrored={activeMirrored}
        pose={pose}
        sourceHeight={dimensions.height}
        sourceWidth={dimensions.width}
      />

      {/* Overlays (PoseStencilOverlay, countdown, etc.) placed behind controls */}
      {children}

      {/* Top Controls: Custom Video Badge & Upload Video Button */}
      <div className="absolute top-3 left-3 z-40 flex items-center gap-2">
        {onUploadVideo ? (
          <>
            <input
              accept="video/mp4,video/webm,video/quicktime"
              className="hidden"
              onChange={handleFileChange}
              ref={fileInputRef}
              type="file"
            />
            <button
              aria-label={t("live.camera.uploadAria")}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--color-surface)]/90 hover:bg-[var(--color-surface)] text-[var(--color-text)] shadow-lg text-xs font-semibold backdrop-blur-md active:scale-95 transition-all border border-[var(--color-border)] cursor-pointer"
              onClick={() => {
                if (fileInputRef.current) {
                  fileInputRef.current.value = "";
                  fileInputRef.current.click();
                }
              }}
              title={t("live.camera.uploadTitle")}
              type="button"
            >
              <Upload aria-hidden="true" className="text-[var(--color-recovery)]" size={15} />
              <span>
                {isCustomVideo ? t("live.camera.changeVideo") : t("live.camera.uploadVideo")}
              </span>
            </button>
          </>
        ) : null}

        {isCustomVideo ? (
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-black/80 backdrop-blur-md text-white text-xs font-semibold shadow-lg border border-white/20">
            <Video className="text-[var(--color-recovery)]" size={14} />
            <span>{t("live.camera.trackingFromVideo")}</span>
            {onClearCustomVideo ? (
              <button
                aria-label={t("live.camera.removeVideoAria")}
                className="ml-1 p-0.5 rounded-full hover:bg-white/20 transition-colors"
                onClick={onClearCustomVideo}
                title={t("live.camera.removeVideoTitle")}
                type="button"
              >
                <X size={14} />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {state === "ready" || isCustomVideo ? null : (
        <div className="camera-stage__placeholder relative z-10 flex flex-col items-center justify-center p-4 text-center">
          <CameraOff aria-hidden="true" className="text-[var(--color-text-muted)] mb-2" size={26} />
          <p className="text-xs font-medium text-[var(--color-text-muted)]">
            {state === "requesting"
              ? t("live.camera.waiting")
              : state === "denied"
                ? t("live.camera.denied")
                : t("live.camera.noCamera")}
          </p>
        </div>
      )}

      {/* Bottom Right Controls (Mirror Toggle & Flip Camera) */}
      <div className="absolute bottom-3 right-3 z-40 flex items-center gap-2">
        {!isCustomVideo && state === "ready" ? (
          <button
            aria-label={
              activeMirrored
                ? t("live.camera.disableMirrorAria")
                : t("live.camera.enableMirrorAria")
            }
            aria-pressed={activeMirrored}
            className={`camera-stage__mirror p-2.5 rounded-full shadow-md backdrop-blur-md active:scale-95 transition-all ${
              activeMirrored
                ? "bg-[var(--color-action)] text-[var(--color-action-contrast)]"
                : "bg-[var(--color-surface)] text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)]"
            }`}
            onClick={() => setIsMirrored((prev) => !prev)}
            title={
              activeMirrored ? t("live.camera.mirrorOnTitle") : t("live.camera.mirrorOffTitle")
            }
            type="button"
          >
            <ArrowLeftRight aria-hidden="true" size={16} />
          </button>
        ) : null}

        {onFlip && !isCustomVideo && state === "ready" ? (
          <button
            aria-label={t("live.camera.switchCameraAria")}
            className="camera-stage__flip p-2.5 rounded-full bg-[var(--color-surface)] text-[var(--color-text)] shadow-md hover:bg-[var(--color-surface-subtle)] active:scale-95 transition-all"
            onClick={onFlip}
            title={t("live.camera.switchCameraTitle")}
            type="button"
          >
            <RefreshCw aria-hidden="true" size={16} />
          </button>
        ) : null}
      </div>
    </div>
  );
}
