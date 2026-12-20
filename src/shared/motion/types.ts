export type CueSeverity = 1 | 2;

export type AppLocale = "vi" | "en";

export type CoachingStyle = "normal" | "strict" | "gentle";

export type LocalizedText =
  | string
  | {
      vi?: string;
      en?: string;
      [lang: string]: string | undefined;
    };

export interface VoiceStyleLocaleEntry {
  text: string;
  url?: string;
}

export interface VoiceStyleContent {
  text?: string;
  url?: string;
  vi?: VoiceStyleLocaleEntry;
  en?: VoiceStyleLocaleEntry;
  [lang: string]: VoiceStyleLocaleEntry | string | undefined;
}

export interface VoiceSeverityItem {
  severity_level: number;
  status: string;
  styles: Record<string, VoiceStyleContent>;
}

export interface VoiceFeedbackMetric {
  error_code?: string;
  metric_name?: string;
  description?: LocalizedText;
  severities: {
    warning?: VoiceSeverityItem;
    danger?: VoiceSeverityItem;
    [key: string]: VoiceSeverityItem | undefined;
  };
}

export interface AudioCooldownSeconds {
  warning?: number;
  danger?: number;
}

export interface ExerciseDialogueFile {
  schema_version?: string;
  exercise?: string;
  display_name?: LocalizedText;
  description?: LocalizedText;
  audio_cooldown_seconds?: AudioCooldownSeconds;
  voice_feedbacks?: Record<string, VoiceFeedbackMetric>;
}

export interface RepLogEntry {
  repNumber: number;
  romPercentage: number;
  errorCodes: string[];
  jointAngles?: Record<string, number>;
}

export interface SetTelemetry {
  reps: RepLogEntry[];
  countedReps: number;
  /** Mean ROM of counted reps, 0-100. */
  averageRom: number | null;
  errorCount: number;
  /** Share of frames with a usable skeleton — BR-CC-02. */
  validFrameRatio: number;
  secondsPerRep: number;
  // Set form score from the Go referee, 0-100 (single source of truth)
  formScore?: number | null;
}
