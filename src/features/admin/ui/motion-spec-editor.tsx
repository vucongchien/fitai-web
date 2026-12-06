"use client";

import {
  AlertCircle,
  CheckCircle2,
  Code2,
  FileCode,
  FileJson,
  Mic,
  Pause,
  Play,
  Plus,
  Save,
  Sliders,
  Sparkles,
  Trash2,
  UploadCloud,
  Volume2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import {
  getPresignedUploadUrl,
  patchMotionSpecificationAsset,
  updateMotionSpecification,
} from "@/features/admin/api/admin-motion-spec-service";
import type {
  AdminMotionSpecification,
  DialogueSeverities,
  PoseRuleConfig,
} from "@/features/admin/domain/admin-motion-spec-types";
import { toast } from "@/shared/ui/toast";

export interface MotionSpecEditorProps {
  spec: AdminMotionSpecification;
  onSaveSuccess?: (updated: AdminMotionSpecification) => void;
}

export function MotionSpecEditor({ spec, onSaveSuccess }: MotionSpecEditorProps) {
  const t = useTranslations("common.adminExercises");
  const fieldIdBase = useId();
  const [activeTab, setActiveTab] = useState<"general" | "rules" | "voice">("general");

  // General fields
  const [onnxPoseUrl, setOnnxPoseUrl] = useState(spec.onnxPoseUrl || "");
  const [onnxReidUrl, setOnnxReidUrl] = useState(spec.onnxReidUrl || "");
  const [localRulesUrl, setLocalRulesUrl] = useState(spec.localRulesUrl || "");
  const [dialogueEngineUrl, setDialogueEngineUrl] = useState(spec.dialogueEngineUrl || "");
  const [recommendedCameraAngle, setRecommendedCameraAngle] = useState(
    spec.recommendedCameraAngle || "side",
  );

  // Pose Rules state (null if not configured)
  const [poseRules, setPoseRules] = useState<PoseRuleConfig | null>(spec.poseRules || null);

  // Dialogue Engine state
  const [personalityId, setPersonalityId] = useState(spec.dialogueEngine?.personalityId || "");
  const [cooldowns, setCooldowns] = useState<Record<string, number>>(
    spec.dialogueEngine?.cooldowns || {},
  );
  const [dialogueMap, setDialogueMap] = useState<Record<string, DialogueSeverities>>(
    spec.dialogueEngine?.dialogueMap || {},
  );

  // Audio preview state
  const [playingAudioUrl, setPlayingAudioUrl] = useState<string | null>(null);

  // Uploading state
  const [isUploadingRuleFile, setIsUploadingRuleFile] = useState(false);
  const [isUploadingVoiceFile, setIsUploadingVoiceFile] = useState(false);
  const [isSavingGeneral, setIsSavingGeneral] = useState(false);
  const [isPatchingRules, setIsPatchingRules] = useState(false);
  const [isPatchingVoice, setIsPatchingVoice] = useState(false);

  // New Error Code Inputs
  const [newErrorCode, setNewErrorCode] = useState("");
  const [newErrorDesc, setNewErrorDesc] = useState("");

  // Handle General Spec Save
  const handleSaveGeneral = async () => {
    setIsSavingGeneral(true);
    try {
      const updated = await updateMotionSpecification({
        exerciseId: spec.exerciseId,
        onnxPoseUrl,
        onnxReidUrl,
        localRulesUrl,
        dialogueEngineUrl,
        recommendedCameraAngle,
      });
      toast.success(t("motionSpecUpdated"));
      if (onSaveSuccess) onSaveSuccess(updated);
    } catch (err) {
      toast.error("Failed to save Motion Spec: " + String(err));
    } finally {
      setIsSavingGeneral(false);
    }
  };

  // Upload Rule File JSON
  const handleRuleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingRuleFile(true);
    try {
      const presigned = await getPresignedUploadUrl(file.name, file.type || "application/json");

      // Parse local JSON to state preview
      const fileText = await file.text();
      try {
        const parsed = JSON.parse(fileText);
        setPoseRules((prev) => ({ ...prev, ...parsed }));
        toast.success(`Loaded rule JSON file: ${file.name}`);
      } catch (err) {
        toast.info(t("uploadedNotJson"));
      }

      setLocalRulesUrl(presigned.fileUrl);
      toast.success(`Uploaded rule file successfully! URL: ${presigned.fileUrl}`);
    } catch (err) {
      toast.error("Failed to upload rule file: " + String(err));
    } finally {
      setIsUploadingRuleFile(false);
    }
  };

  // Upload Voice File Audio (.mp3 / .wav) or JSON
  const handleVoiceFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingVoiceFile(true);
    try {
      const isAudio =
        file.type.startsWith("audio/") || file.name.endsWith(".mp3") || file.name.endsWith(".wav");
      const presigned = await getPresignedUploadUrl(
        file.name,
        file.type || (isAudio ? "audio/mpeg" : "application/json"),
      );

      if (!isAudio) {
        // Dialogue JSON
        const text = await file.text();
        try {
          const parsed = JSON.parse(text);
          if (parsed.dialogueMap) setDialogueMap(parsed.dialogueMap);
          if (parsed.cooldowns) setCooldowns(parsed.cooldowns);
          if (parsed.personalityId) setPersonalityId(parsed.personalityId);
          toast.success(t("loadedVoiceConfig"));
        } catch (err) {
          toast.info(t("dialogueNotJson"));
        }
        setDialogueEngineUrl(presigned.fileUrl);
      } else {
        toast.success(`Uploaded voice audio successfully! URL: ${presigned.fileUrl}`);
      }
    } catch (err) {
      toast.error("Failed to upload voice file: " + String(err));
    } finally {
      setIsUploadingVoiceFile(false);
    }
  };

  // Patch Pose Rules JSON
  const handlePatchPoseRules = async () => {
    setIsPatchingRules(true);
    try {
      const res = await patchMotionSpecificationAsset({
        exerciseId: spec.exerciseId,
        assetType: "POSE_RULES",
        patchJson: JSON.stringify(poseRules, null, 2),
      });
      setLocalRulesUrl(res.fileUrl);
      toast.success(t("patchedPoseRules"));
      if (onSaveSuccess) {
        onSaveSuccess({
          ...spec,
          localRulesUrl: res.fileUrl,
          poseRules: poseRules ?? undefined,
        });
      }
    } catch (err) {
      toast.error("Failed to patch rule file: " + String(err));
    } finally {
      setIsPatchingRules(false);
    }
  };

  // Patch Dialogue Engine Voice Config
  const handlePatchDialogueConfig = async () => {
    setIsPatchingVoice(true);
    try {
      const fullConfig = {
        personalityId,
        cooldowns,
        dialogueMap,
      };

      const res = await patchMotionSpecificationAsset({
        exerciseId: spec.exerciseId,
        assetType: "DIALOGUE_CONFIG",
        patchJson: JSON.stringify(fullConfig, null, 2),
      });
      setDialogueEngineUrl(res.fileUrl);
      toast.success(t("patchedVoiceDialogue"));
      if (onSaveSuccess) {
        onSaveSuccess({
          ...spec,
          dialogueEngineUrl: res.fileUrl,
          dialogueEngine: fullConfig,
        });
      }
    } catch (err) {
      toast.error("Failed to patch dialogue script: " + String(err));
    } finally {
      setIsPatchingVoice(false);
    }
  };

  // Add Error Rule Code
  const handleAddErrorCode = () => {
    if (!newErrorCode.trim()) return;
    const formatted = newErrorCode.trim().toUpperCase().startsWith("ERR_")
      ? newErrorCode.trim().toUpperCase()
      : `ERR_${newErrorCode.trim().toUpperCase()}`;

    setPoseRules((prev) => {
      const base: PoseRuleConfig = prev || {
        calibration: { minDistanceMeters: 1.5, maxDistanceMeters: 3.0, targetAngle: 90 },
        repCounting: { minRomPercentage: 80 },
        formScoring: { penaltyPerError: 10 },
        errorRules: {},
      };
      return {
        ...base,
        errorRules: {
          ...base.errorRules,
          [formatted]: {
            description: newErrorDesc || "Pose error description",
            joint: "knee_left_right",
            thresholdDegrees: 15,
          },
        },
      };
    });

    setDialogueMap((prev) => ({
      ...prev,
      [formatted]: {
        severity1: [{ text: `Warning: ${newErrorDesc || formatted}`, audioUrl: "" }],
        severity2: [{ text: `Caution: ${newErrorDesc || formatted}`, audioUrl: "" }],
      },
    }));

    setCooldowns((prev) => ({ ...prev, [formatted]: 3.0 }));
    setNewErrorCode("");
    setNewErrorDesc("");
    toast.success(`Added new error code: ${formatted}`);
  };

  // Remove Error Code
  const handleRemoveErrorCode = (code: string) => {
    setPoseRules((prev) => {
      if (!prev) return null;
      const updated = { ...prev.errorRules };
      delete updated[code];
      return { ...prev, errorRules: updated };
    });
    setDialogueMap((prev) => {
      const updated = { ...prev };
      delete updated[code];
      return updated;
    });
    toast.info(`Removed error code ${code}`);
  };

  // Play audio preview
  const handlePlayAudio = (url: string) => {
    if (!url) {
      toast.info(t("noAudioConfigured"));
      return;
    }
    const audio = new Audio(url);
    setPlayingAudioUrl(url);
    audio.play().catch(() => {
      toast.info(`Simulating voice audio playback: ${url}`);
    });
    audio.onended = () => setPlayingAudioUrl(null);
  };

  return (
    <div className="bg-[var(--color-surface)] rounded-[var(--radius-card)] border border-[var(--color-border)] shadow-xs overflow-hidden">
      {/* Editor Tab Navigation */}
      <div className="border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-6 py-3 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <div className="size-9 rounded-[var(--radius-input)] bg-[var(--color-action-soft)] text-[var(--color-action)] flex items-center justify-center font-bold">
            <Sparkles className="size-5" />
          </div>
          <div>
            <h3 className="font-bold text-[var(--color-text)] text-sm font-display">
              {t("editorTitle")}
            </h3>
            <p className="text-xs text-[var(--color-text-muted)]">
              {t("exerciseIdLabel")}{" "}
              <code className="text-[var(--color-action)] font-mono font-bold">
                {spec.exerciseId}
              </code>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-[var(--color-surface-subtle)] p-1 rounded-[var(--radius-input)] border border-[var(--color-border)] text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab("general")}
            className={`px-3 py-1.5 rounded-[var(--radius-input)] transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === "general"
                ? "bg-[var(--color-surface)] text-[var(--color-action)] shadow-xs font-bold border border-[var(--color-border)]"
                : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            }`}
          >
            <Sliders className="size-3.5" />
            <span>{t("tabOverview")}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("rules")}
            className={`px-3 py-1.5 rounded-[var(--radius-input)] transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === "rules"
                ? "bg-[var(--color-surface)] text-[var(--color-action)] shadow-xs font-bold border border-[var(--color-border)]"
                : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            }`}
          >
            <FileCode className="size-3.5" />
            <span>{t("tabPoseRules")}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("voice")}
            className={`px-3 py-1.5 rounded-[var(--radius-input)] transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === "voice"
                ? "bg-[var(--color-surface)] text-[var(--color-action)] shadow-xs font-bold border border-[var(--color-border)]"
                : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            }`}
          >
            <Mic className="size-3.5" />
            <span>{t("tabVoiceFiles")}</span>
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* TAB 1: GENERAL & ONNX MODELS */}
        {activeTab === "general" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor={`${fieldIdBase}-onnxPoseUrl`}
                  className="block text-xs font-bold text-[var(--color-text)] mb-1"
                >
                  {t("onnxPoseUrlLabel")}
                </label>
                <input
                  id={`${fieldIdBase}-onnxPoseUrl`}
                  type="text"
                  value={onnxPoseUrl}
                  onChange={(e) => setOnnxPoseUrl(e.target.value)}
                  placeholder={t("onnxPoseUrlPlaceholder")}
                  className="w-full text-xs px-3 py-2 rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)] border border-[var(--color-border)] focus:border-[var(--color-action)] focus:bg-[var(--color-surface)] text-[var(--color-text)] placeholder:text-[var(--color-text-dim)] focus:outline-hidden focus:ring-2 focus:ring-[var(--color-action-soft)] font-mono"
                />
              </div>

              <div>
                <label
                  htmlFor={`${fieldIdBase}-onnxReidUrl`}
                  className="block text-xs font-bold text-[var(--color-text)] mb-1"
                >
                  {t("onnxReidUrlLabel")}
                </label>
                <input
                  id={`${fieldIdBase}-onnxReidUrl`}
                  type="text"
                  value={onnxReidUrl}
                  onChange={(e) => setOnnxReidUrl(e.target.value)}
                  placeholder={t("onnxReidUrlPlaceholder")}
                  className="w-full text-xs px-3 py-2 rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)] border border-[var(--color-border)] focus:border-[var(--color-action)] focus:bg-[var(--color-surface)] text-[var(--color-text)] placeholder:text-[var(--color-text-dim)] focus:outline-hidden focus:ring-2 focus:ring-[var(--color-action-soft)] font-mono"
                />
              </div>

              <div>
                <label
                  htmlFor={`${fieldIdBase}-localRulesUrl`}
                  className="block text-xs font-bold text-[var(--color-text)] mb-1"
                >
                  {t("poseRulesUrlLabel")}
                </label>
                <input
                  id={`${fieldIdBase}-localRulesUrl`}
                  type="text"
                  value={localRulesUrl}
                  onChange={(e) => setLocalRulesUrl(e.target.value)}
                  placeholder={t("poseRulesUrlPlaceholder")}
                  className="w-full text-xs px-3 py-2 rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)] border border-[var(--color-border)] focus:border-[var(--color-action)] focus:bg-[var(--color-surface)] text-[var(--color-text)] placeholder:text-[var(--color-text-dim)] focus:outline-hidden focus:ring-2 focus:ring-[var(--color-action-soft)] font-mono"
                />
              </div>

              <div>
                <label
                  htmlFor={`${fieldIdBase}-dialogueEngineUrl`}
                  className="block text-xs font-bold text-[var(--color-text)] mb-1"
                >
                  {t("dialogueUrlLabel")}
                </label>
                <input
                  id={`${fieldIdBase}-dialogueEngineUrl`}
                  type="text"
                  value={dialogueEngineUrl}
                  onChange={(e) => setDialogueEngineUrl(e.target.value)}
                  placeholder={t("dialogueUrlPlaceholder")}
                  className="w-full text-xs px-3 py-2 rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)] border border-[var(--color-border)] focus:border-[var(--color-action)] focus:bg-[var(--color-surface)] text-[var(--color-text)] placeholder:text-[var(--color-text-dim)] focus:outline-hidden focus:ring-2 focus:ring-[var(--color-action-soft)] font-mono"
                />
              </div>

              <div>
                <label
                  htmlFor={`${fieldIdBase}-recommendedCameraAngle`}
                  className="block text-xs font-bold text-[var(--color-text)] mb-1"
                >
                  {t("recommendedCameraAngleLabel")}
                </label>
                <select
                  id={`${fieldIdBase}-recommendedCameraAngle`}
                  value={recommendedCameraAngle}
                  onChange={(e) => setRecommendedCameraAngle(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)] border border-[var(--color-border)] focus:border-[var(--color-action)] focus:bg-[var(--color-surface)] text-[var(--color-text)] focus:outline-hidden focus:ring-2 focus:ring-[var(--color-action-soft)] font-semibold cursor-pointer"
                >
                  <option value="side">{t("cameraAngleSide")}</option>
                  <option value="front">{t("cameraAngleFront")}</option>
                  <option value="45_degree">{t("cameraAngleDiagonal")}</option>
                  <option value="overhead">{t("cameraAngleOverhead")}</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end pt-4 border-t border-[var(--color-border)]">
              <button
                type="button"
                onClick={handleSaveGeneral}
                disabled={isSavingGeneral}
                className="px-5 py-2.5 rounded-[var(--radius-input)] bg-[var(--color-action)] hover:opacity-90 text-[var(--color-action-contrast)] font-bold text-xs transition-colors shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Save className="size-4" />
                <span>{isSavingGeneral ? "Saving..." : "Save Motion Spec"}</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: POSE RULES */}
        {activeTab === "rules" && (
          <div className="space-y-6">
            {/* Header Action Upload */}
            <div className="p-4 rounded-[var(--radius-card)] bg-[var(--color-effort-soft)]/50 border border-[var(--color-effort)]/20 flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-3">
                <FileJson className="size-6 text-[var(--color-effort)]" />
                <div>
                  <h4 className="text-xs font-bold text-[var(--color-text)]">
                    {t("localPoseRulesTitle")}
                  </h4>
                  <p className="text-[11px] text-[var(--color-text-muted)]">
                    {t("localPoseRulesDesc")}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <label className="cursor-pointer px-3 py-1.5 rounded-[var(--radius-input)] bg-[var(--color-effort)] hover:opacity-90 text-white text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs">
                  <UploadCloud className="size-4" />
                  <span>{isUploadingRuleFile ? "Uploading..." : "Upload Rule File (.json)"}</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleRuleFileUpload}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={handlePatchPoseRules}
                  disabled={isPatchingRules || !poseRules}
                  className="px-4 py-1.5 rounded-[var(--radius-input)] bg-[var(--color-action)] hover:opacity-90 text-[var(--color-action-contrast)] text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <Save className="size-4" />
                  <span>{isPatchingRules ? "Patching..." : "Patch Rule File to S3"}</span>
                </button>
              </div>
            </div>

            {!poseRules ? (
              <div className="p-8 text-center text-xs text-[var(--color-text-dim)] border border-dashed border-[var(--color-effort)]/40 bg-[var(--color-effort-soft)]/20 rounded-[var(--radius-card)] space-y-3">
                <FileJson className="size-8 text-[var(--color-effort)] mx-auto" />
                <div>
                  <p className="font-bold text-[var(--color-text)] text-sm">
                    {t("noPoseRulesTitle")}
                  </p>
                  <p className="text-[var(--color-text-muted)] mt-1">
                    {t("noPoseRulesDesc")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setPoseRules({
                      calibration: {
                        minDistanceMeters: 1.5,
                        maxDistanceMeters: 3.0,
                        targetAngle: 90,
                      },
                      repCounting: { minRomPercentage: 80 },
                      formScoring: { penaltyPerError: 10 },
                      errorRules: {},
                    })
                  }
                  className="px-4 py-2 rounded-[var(--radius-input)] bg-[var(--color-effort)] hover:opacity-90 text-white font-bold text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Plus className="size-4" />
                  <span>{t("initPoseRules")}</span>
                </button>
              </div>
            ) : (
              <>
                {/* Threshold & Calibration Parameters */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 rounded-[var(--radius-card)] bg-[var(--color-surface-subtle)] border border-[var(--color-border)] space-y-3">
                    <h5 className="text-xs font-bold text-[var(--color-text)] flex items-center gap-1.5">
                      <Sliders className="size-3.5 text-[var(--color-action)]" />
                      <span>{t("cameraCalibration")}</span>
                    </h5>
                    <div>
                      <label
                        htmlFor={`${fieldIdBase}-minDistanceMeters`}
                        className="text-[11px] text-[var(--color-text-muted)] font-medium"
                      >
                        {t("minDistanceLabel")}
                      </label>
                      <input
                        id={`${fieldIdBase}-minDistanceMeters`}
                        type="number"
                        step="0.1"
                        value={poseRules.calibration.minDistanceMeters}
                        onChange={(e) =>
                          setPoseRules({
                            ...poseRules,
                            calibration: {
                              ...poseRules.calibration,
                              minDistanceMeters: Number.parseFloat(e.target.value) || 1.0,
                            },
                          })
                        }
                        className="w-full text-xs px-2.5 py-1.5 rounded-[var(--radius-input)] bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)] mt-1 font-bold"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`${fieldIdBase}-maxDistanceMeters`}
                        className="text-[11px] text-[var(--color-text-muted)] font-medium"
                      >
                        {t("maxDistanceLabel")}
                      </label>
                      <input
                        id={`${fieldIdBase}-maxDistanceMeters`}
                        type="number"
                        step="0.1"
                        value={poseRules.calibration.maxDistanceMeters}
                        onChange={(e) =>
                          setPoseRules({
                            ...poseRules,
                            calibration: {
                              ...poseRules.calibration,
                              maxDistanceMeters: Number.parseFloat(e.target.value) || 3.0,
                            },
                          })
                        }
                        className="w-full text-xs px-2.5 py-1.5 rounded-[var(--radius-input)] bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)] mt-1 font-bold"
                      />
                    </div>
                  </div>

                  <div className="p-4 rounded-[var(--radius-card)] bg-[var(--color-surface-subtle)] border border-[var(--color-border)] space-y-3">
                    <h5 className="text-xs font-bold text-[var(--color-text)] flex items-center gap-1.5">
                      <CheckCircle2 className="size-3.5 text-[var(--color-recovery)]" />
                      <span>{t("repCountingRules")}</span>
                    </h5>
                    <div>
                      <label
                        htmlFor={`${fieldIdBase}-minRomPercentage`}
                        className="text-[11px] text-[var(--color-text-muted)] font-medium"
                      >
                        {t("minRomLabel")}
                      </label>
                      <input
                        id={`${fieldIdBase}-minRomPercentage`}
                        type="number"
                        step="1"
                        value={poseRules.repCounting.minRomPercentage}
                        onChange={(e) =>
                          setPoseRules({
                            ...poseRules,
                            repCounting: {
                              minRomPercentage: Number.parseFloat(e.target.value) || 70,
                            },
                          })
                        }
                        className="w-full text-xs px-2.5 py-1.5 rounded-[var(--radius-input)] bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)] mt-1 font-bold"
                      />
                    </div>
                  </div>

                  <div className="p-4 rounded-[var(--radius-card)] bg-[var(--color-surface-subtle)] border border-[var(--color-border)] space-y-3">
                    <h5 className="text-xs font-bold text-[var(--color-text)] flex items-center gap-1.5">
                      <AlertCircle className="size-3.5 text-[var(--color-effort)]" />
                      <span>{t("formScoringPenalties")}</span>
                    </h5>
                    <div>
                      <label
                        htmlFor={`${fieldIdBase}-penaltyPerError`}
                        className="text-[11px] text-[var(--color-text-muted)] font-medium"
                      >
                        {t("penaltyPerErrorLabel")}
                      </label>
                      <input
                        id={`${fieldIdBase}-penaltyPerError`}
                        type="number"
                        step="1"
                        value={poseRules.formScoring.penaltyPerError}
                        onChange={(e) =>
                          setPoseRules({
                            ...poseRules,
                            formScoring: {
                              penaltyPerError: Number.parseFloat(e.target.value) || 10,
                            },
                          })
                        }
                        className="w-full text-xs px-2.5 py-1.5 rounded-[var(--radius-input)] bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)] mt-1 font-bold"
                      />
                    </div>
                  </div>
                </div>

                {/* Error Rules Table */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h5 className="text-xs font-bold text-[var(--color-text)] uppercase tracking-wider">
                      {t("poseErrorRulesList")}
                    </h5>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder={t("errorCodePlaceholder")}
                        value={newErrorCode}
                        onChange={(e) => setNewErrorCode(e.target.value)}
                        className="text-xs px-3 py-1.5 rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)] border border-[var(--color-border)] text-[var(--color-text)] placeholder:text-[var(--color-text-dim)] w-52 font-mono uppercase"
                      />
                      <input
                        type="text"
                        placeholder={t("errorDescPlaceholder")}
                        value={newErrorDesc}
                        onChange={(e) => setNewErrorDesc(e.target.value)}
                        className="text-xs px-3 py-1.5 rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)] border border-[var(--color-border)] text-[var(--color-text)] placeholder:text-[var(--color-text-dim)] w-64"
                      />
                      <button
                        type="button"
                        onClick={handleAddErrorCode}
                        className="px-3 py-1.5 rounded-[var(--radius-input)] bg-[var(--color-action)] hover:opacity-90 text-[var(--color-action-contrast)] text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="size-3.5" />
                        <span>{t("addButton")}</span>
                      </button>
                    </div>
                  </div>

                  <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[var(--color-surface-subtle)] border-b border-[var(--color-border)] font-bold text-[var(--color-text-muted)]">
                        <tr>
                          <th className="p-3">{t("colErrorCode")}</th>
                          <th className="p-3">{t("colDescription")}</th>
                          <th className="p-3">{t("colTrackedJoint")}</th>
                          <th className="p-3">{t("colDeviationThreshold")}</th>
                          <th className="p-3 text-right">{t("colActions")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-border)]">
                        {Object.entries(poseRules.errorRules || {}).map(([code, item]) => (
                          <tr key={code} className="hover:bg-[var(--color-surface-subtle)]/60">
                            <td className="p-3 font-mono font-bold text-[var(--color-action)]">
                              {code}
                            </td>
                            <td className="p-3 font-medium text-[var(--color-text)]">
                              {item.description}
                            </td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)] text-[var(--color-text)] border border-[var(--color-border)] font-mono text-[11px]">
                                {item.joint}
                              </span>
                            </td>
                            <td className="p-3 font-bold text-[var(--color-text)]">
                              {item.thresholdDegrees || 15}°
                            </td>
                            <td className="p-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleRemoveErrorCode(code)}
                                className="p-1.5 rounded-[var(--radius-input)] text-[var(--color-text-muted)] hover:text-[var(--color-effort)] hover:bg-[var(--color-effort-soft)] transition-colors cursor-pointer"
                              >
                                <Trash2 className="size-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Live JSON Preview */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-text)]">
                    <Code2 className="size-4 text-[var(--color-action)]" />
                    <span>{t("previewRuleJson")}</span>
                  </div>
                  <pre className="p-4 rounded-[var(--radius-card)] bg-[var(--color-surface-subtle)] text-[var(--color-text)] font-mono text-xs overflow-x-auto max-h-60 leading-relaxed border border-[var(--color-border)]">
                    {JSON.stringify(poseRules, null, 2)}
                  </pre>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 3: AUDIO & VOICE (DIALOGUE ENGINE) */}
        {activeTab === "voice" && (
          <div className="space-y-6">
            {/* Header Action Upload */}
            <div className="p-4 rounded-[var(--radius-card)] bg-[var(--color-action-soft)]/50 border border-[var(--color-action)]/20 flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-3">
                <Mic className="size-6 text-[var(--color-action)]" />
                <div>
                  <h4 className="text-xs font-bold text-[var(--color-text)]">
                    {t("voiceFilesTitle")}
                  </h4>
                  <p className="text-[11px] text-[var(--color-text-muted)]">
                    {t("voiceFilesDesc")}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <label className="cursor-pointer px-3 py-1.5 rounded-[var(--radius-input)] bg-[var(--color-action)] hover:opacity-90 text-[var(--color-action-contrast)] text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs">
                  <UploadCloud className="size-4" />
                  <span>
                    {isUploadingVoiceFile ? "Uploading..." : "Upload Audio / Dialogue (.json)"}
                  </span>
                  <input
                    type="file"
                    accept=".mp3,.wav,.ogg,.json,audio/mpeg,audio/wav,application/json"
                    onChange={handleVoiceFileUpload}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={handlePatchDialogueConfig}
                  disabled={isPatchingVoice}
                  className="px-4 py-1.5 rounded-[var(--radius-input)] bg-[var(--color-recovery)] hover:opacity-90 text-white text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <Save className="size-4" />
                  <span>{isPatchingVoice ? "Patching..." : "Patch Dialogue Script to S3"}</span>
                </button>
              </div>
            </div>

            {/* Coach Personality ID */}
            <div className="flex items-center gap-4 bg-[var(--color-surface-subtle)] p-4 rounded-[var(--radius-card)] border border-[var(--color-border)]">
              <div>
                <label
                  htmlFor={`${fieldIdBase}-personalityId`}
                  className="block text-xs font-bold text-[var(--color-text)] mb-1"
                >
                  {t("coachPersonalityIdLabel")}
                </label>
                <input
                  id={`${fieldIdBase}-personalityId`}
                  type="text"
                  value={personalityId}
                  onChange={(e) => setPersonalityId(e.target.value)}
                  className="text-xs px-3 py-1.5 rounded-[var(--radius-input)] border border-[var(--color-border)] font-bold text-[var(--color-action)] bg-[var(--color-surface)] w-56"
                />
              </div>

              <div className="text-xs text-[var(--color-text-muted)]">
                {t("coachVoiceSetHint")}
              </div>
            </div>

            {/* Dialogue Map Cards */}
            <div className="space-y-4">
              <h5 className="text-xs font-bold text-[var(--color-text)] uppercase tracking-wider">
                {t("dialogueScriptsTitle")}
              </h5>

              {Object.keys(dialogueMap).length === 0 && (
                <div className="p-8 text-center text-xs text-[var(--color-text-dim)] border border-dashed border-[var(--color-action)]/30 bg-[var(--color-action-soft)]/20 rounded-[var(--radius-card)] space-y-3">
                  <Mic className="size-8 text-[var(--color-action)] mx-auto" />
                  <div>
                    <p className="font-bold text-[var(--color-text)] text-sm">
                      {t("noVoiceDataTitle")}
                    </p>
                    <p className="text-[var(--color-text-muted)] mt-1">
                      {t("noVoiceDataDesc")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPersonalityId("coach_alex");
                      setDialogueMap({
                        ERR_FORM_NOTICE: {
                          severity1: [{ text: "Maintain proper form!", audioUrl: "" }],
                          severity2: [{ text: "Correct your posture immediately!", audioUrl: "" }],
                        },
                      });
                      setCooldowns({ ERR_FORM_NOTICE: 3.0 });
                    }}
                    className="px-4 py-2 rounded-[var(--radius-input)] bg-[var(--color-action)] hover:opacity-90 text-[var(--color-action-contrast)] font-bold text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Plus className="size-4" />
                    <span>{t("initDialogueScript")}</span>
                  </button>
                </div>
              )}

              {Object.entries(dialogueMap).map(([code, item]) => (
                <div
                  key={code}
                  className="p-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-xs space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-[var(--color-action)] text-xs px-2.5 py-1 rounded-[var(--radius-input)] bg-[var(--color-action-soft)] border border-[var(--color-action)]/20">
                        {code}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-[var(--color-text-muted)] font-medium">
                          {t("cooldownLabel")}
                        </span>
                        <input
                          type="number"
                          step="0.5"
                          value={cooldowns[code] ?? 3.0}
                          onChange={(e) =>
                            setCooldowns({
                              ...cooldowns,
                              [code]: Number.parseFloat(e.target.value) || 3.0,
                            })
                          }
                          className="w-20 text-xs px-2 py-1 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text)] font-bold"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveErrorCode(code)}
                      className="text-xs text-[var(--color-effort)] hover:opacity-80 font-semibold cursor-pointer"
                    >
                      {t("deleteErrorScript")}
                    </button>
                  </div>

                  {/* Severity 1 */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-[var(--color-effort)] flex items-center gap-1.5">
                      <Volume2 className="size-4" />
                      <span>{t("severity1Label")}</span>
                    </div>

                    {item.severity1.map((opt, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center"
                      >
                        <input
                          type="text"
                          value={opt.text}
                          onChange={(e) => {
                            const newSev1 = [...item.severity1];
                            newSev1[idx].text = e.target.value;
                            setDialogueMap({
                              ...dialogueMap,
                              [code]: { ...item, severity1: newSev1 },
                            });
                          }}
                          placeholder={t("reminderDialoguePlaceholder")}
                          className="md:col-span-6 text-xs px-3 py-1.5 rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)] border border-[var(--color-border)] text-[var(--color-text)] font-medium"
                        />
                        <input
                          type="text"
                          value={opt.audioUrl}
                          onChange={(e) => {
                            const newSev1 = [...item.severity1];
                            newSev1[idx].audioUrl = e.target.value;
                            setDialogueMap({
                              ...dialogueMap,
                              [code]: { ...item, severity1: newSev1 },
                            });
                          }}
                          placeholder={t("voiceAudioUrlPlaceholder")}
                          className="md:col-span-5 text-xs px-3 py-1.5 rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)] border border-[var(--color-border)] text-[var(--color-text)] font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => handlePlayAudio(opt.audioUrl)}
                          className="md:col-span-1 p-1.5 rounded-[var(--radius-input)] bg-[var(--color-action-soft)] hover:bg-[var(--color-action)]/20 text-[var(--color-action)] flex items-center justify-center cursor-pointer"
                          title={t("previewAudio")}
                        >
                          {playingAudioUrl === opt.audioUrl ? (
                            <Pause className="size-4 text-[var(--color-action)] animate-pulse" />
                          ) : (
                            <Play className="size-4" />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Severity 2 */}
                  <div className="space-y-2 pt-2">
                    <div className="text-xs font-bold text-[var(--color-effort)] flex items-center gap-1.5">
                      <Volume2 className="size-4" />
                      <span>{t("severity2Label")}</span>
                    </div>

                    {item.severity2.map((opt, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center"
                      >
                        <input
                          type="text"
                          value={opt.text}
                          onChange={(e) => {
                            const newSev2 = [...item.severity2];
                            newSev2[idx].text = e.target.value;
                            setDialogueMap({
                              ...dialogueMap,
                              [code]: { ...item, severity2: newSev2 },
                            });
                          }}
                          placeholder={t("criticalWarningPlaceholder")}
                          className="md:col-span-6 text-xs px-3 py-1.5 rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)] border border-[var(--color-border)] text-[var(--color-text)] font-medium"
                        />
                        <input
                          type="text"
                          value={opt.audioUrl}
                          onChange={(e) => {
                            const newSev2 = [...item.severity2];
                            newSev2[idx].audioUrl = e.target.value;
                            setDialogueMap({
                              ...dialogueMap,
                              [code]: { ...item, severity2: newSev2 },
                            });
                          }}
                          placeholder={t("voiceAudioUrlPlaceholder")}
                          className="md:col-span-5 text-xs px-3 py-1.5 rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)] border border-[var(--color-border)] text-[var(--color-text)] font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => handlePlayAudio(opt.audioUrl)}
                          className="md:col-span-1 p-1.5 rounded-[var(--radius-input)] bg-[var(--color-action-soft)] hover:bg-[var(--color-action)]/20 text-[var(--color-action)] flex items-center justify-center cursor-pointer"
                          title={t("previewAudio")}
                        >
                          {playingAudioUrl === opt.audioUrl ? (
                            <Pause className="size-4 text-[var(--color-action)] animate-pulse" />
                          ) : (
                            <Play className="size-4" />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Dialogue Live JSON Preview */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-text)]">
                <Code2 className="size-4 text-[var(--color-action)]" />
                <span>{t("previewDialogueJson")}</span>
              </div>
              <pre className="p-4 rounded-[var(--radius-card)] bg-[var(--color-surface-subtle)] text-[var(--color-text)] font-mono text-xs overflow-x-auto max-h-60 leading-relaxed border border-[var(--color-border)]">
                {JSON.stringify(
                  {
                    personalityId,
                    cooldowns,
                    dialogueMap,
                  },
                  null,
                  2,
                )}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
