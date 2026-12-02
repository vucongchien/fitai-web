export type CueSeverity = 1 | 2;

export interface VoiceStyleContent {
  text: string;
  url?: string;
}

export interface VoiceSeverityItem {
  severity_level: number;
  status: string;
  styles: Record<string, VoiceStyleContent>;
}

export interface VoiceFeedbackMetric {
  metric_name: string;
  description?: string;
  severities: {
    warning?: VoiceSeverityItem;
    danger?: VoiceSeverityItem;
    [key: string]: VoiceSeverityItem | undefined;
  };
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
  averageRom: number;
  errorCount: number;
  /** Share of frames with a usable skeleton — BR-CC-02. */
  validFrameRatio: number;
  secondsPerRep: number;
  // Set form score from the Go referee, 0-100 (single source of truth)
  formScore?: number | null;
}
