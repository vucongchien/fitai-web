"use client";

import { FileCheck, Sliders, X } from "lucide-react";
import { useCallback, useRef, useState } from "react";

import type { CoachCue, FormRule, MotionSpec } from "@/features/workout/model/live-session.types";
import { toast } from "@/shared/ui/toast";

export function RuleVoiceModal({
  isOpen,
  onClose,
  onUpdateSpec,
  spec,
}: {
  isOpen: boolean;
  onClose: () => void;
  spec: MotionSpec | null;
  onUpdateSpec?: (newSpec: MotionSpec) => void;
}) {
  const [rules, setRules] = useState<FormRule[]>(spec?.rules ?? []);
  const [cues, setCues] = useState<CoachCue[]>(spec?.cues ?? []);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) {
        return;
      }
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const json = JSON.parse(evt.target?.result as string);
          const loadedRules: FormRule[] = json.rules || json.form_rules || [];
          const loadedCues: CoachCue[] = json.cues || json.coach_cues || [];
          const loadedCooldowns: Record<string, number> =
            json.cueCooldownSec || json.cooldowns || {};

          setRules(loadedRules);
          setCues(loadedCues);

          if (spec && onUpdateSpec) {
            const updated: MotionSpec = {
              ...spec,
              cueCooldownSec: { ...spec.cueCooldownSec, ...loadedCooldowns },
              cues: loadedCues.length > 0 ? loadedCues : spec.cues,
              rules: loadedRules.length > 0 ? loadedRules : spec.rules,
            };
            onUpdateSpec(updated);
          }
          toast.success("Rule and Voice configuration loaded successfully!");
        } catch (err) {
          toast.error("Invalid JSON file. Please check the format!");
          console.warn("[RuleVoiceModal] Invalid JSON file:", err);
        }
      };
      reader.readAsText(file);
    },
    [onUpdateSpec, spec],
  );

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg rounded-[var(--radius-hero)] shadow-2xl overflow-hidden flex flex-col max-h-[85vh] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)]">
          <div className="flex items-center gap-2 font-semibold text-base text-[var(--color-text)]">
            <Sliders size={18} className="text-[var(--color-action)]" />
            <span>Configure Rules</span>
          </div>
          <button
            aria-label="Close modal"
            className="p-1 rounded-full transition-colors cursor-pointer text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            onClick={onClose}
            type="button"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-6 flex-1 text-sm text-[var(--color-text)]">
          {/* Section 1: Upload Custom Rule JSON */}
          <div className="p-4 rounded-[var(--radius-card)] border border-[var(--color-action)] bg-[var(--color-action-soft)] space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold flex items-center gap-1.5 text-[var(--color-action-ink)]">
                <FileCheck size={16} />
                <span>Load Rule File (Rule JSON)</span>
              </span>
              <input
                accept=".json"
                className="hidden"
                onChange={handleFileUpload}
                ref={fileInputRef}
                type="file"
              />
              <button
                className="px-3 py-1.5 rounded-[var(--radius-input)] text-[var(--color-action-contrast)] bg-[var(--color-action)] font-medium text-xs shadow-xs transition-all cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
                type="button"
              >
                Upload .JSON
              </button>
            </div>
            <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
              Upload a JSON rule file to redefine joint thresholds (`thresholdDeg`), pose check
              types, and cue alerts.
            </p>
          </div>

          {/* Section 2: Active Rules & Cues List */}
          <div className="space-y-3">
            <h4 className="font-semibold text-xs uppercase tracking-wider text-[var(--color-text-muted)]">
              Active Rules ({rules.length}) & Cues ({cues.length})
            </h4>
            {rules.length === 0 ? (
              <div className="p-3 text-center text-xs rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)]">
                No custom rules configured. Using default AI model rules.
              </div>
            ) : (
              <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                {rules.map((rule, idx) => (
                  <div
                    key={rule.code || idx}
                    className="p-2.5 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] flex items-center justify-between text-xs"
                  >
                    <span className="font-medium text-[var(--color-text)]">
                      {rule.message || rule.code}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                      {rule.kind} ({rule.thresholdDeg}°)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)] flex justify-end">
          <button
            className="px-5 py-2 rounded-[var(--radius-input)] text-[var(--color-action-contrast)] bg-[var(--color-action)] font-semibold text-xs shadow-xs transition-all cursor-pointer"
            onClick={onClose}
            type="button"
          >
            Close & Apply
          </button>
        </div>
      </div>
    </div>
  );
}
