// Web Audio API tone synthesizer fallback and audio cues

import { resolveCachedAudioUrl } from "@/features/workout/domain/audio-cache";

export {
  getCountAudioUrl,
  getLifecycleAudioUrl,
  getSystemCueAudioUrl,
  type LifecycleCueCode,
  SYSTEM_CUE_AUDIO_KEYS_LIST,
} from "@/features/workout/domain/audio-urls";

let globalAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") {
    return null;
  }
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) {
    return null;
  }
  if (!globalAudioCtx) {
    globalAudioCtx = new AudioCtx();
  }
  if (globalAudioCtx.state === "suspended") {
    void globalAudioCtx.resume().catch(() => {});
  }
  return globalAudioCtx;
}

export type CueToneType = "start" | "end" | "good" | "warning" | "error";

// Synthesize audio tone directly via Web Audio API
export function playSyntheticCueTone(type: CueToneType = "good"): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) {
      return;
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === "start") {
      // 2-tone chime đi lên (440Hz -> 880Hz)
      osc.type = "sine";
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.15);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (type === "good") {
      // Âm thanh hoàn thành tốt (587Hz -> 880Hz)
      osc.type = "triangle";
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (type === "warning" || type === "error") {
      // Âm thanh cảnh báo tư thế (330Hz)
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(330, now);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.3);
    } else {
      // End of set (880Hz -> 440Hz)
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.2);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  } catch (error) {
    console.debug("[playSyntheticCueTone] Web Audio not allowed yet:", error);
  }
}

export type SupportedLanguage = "vi-VN" | "en-US";

const VIETNAMESE_DIACRITICS_REGEX =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const VIETNAMESE_UNACCENTED_TOKENS = new Set([
  "khong",
  "xuong",
  "len",
  "mong",
  "lung",
  "bung",
  "dau",
  "goi",
  "tay",
  "chan",
  "gong",
  "siet",
  "tho",
  "hit",
  "thang",
  "ngay",
  "nhung",
  "chut",
  "ban",
  "nhe",
  "bat",
  "dau",
  "hiep",
  "hoan",
  "thanh",
  "nghi",
  "ngoi",
  "lan",
  "dung",
  "nang",
]);

// Detects whether the text is Vietnamese ("vi-VN") or English ("en-US")
export function detectLanguage(text: string): SupportedLanguage {
  if (!text || typeof text !== "string") {
    return "en-US";
  }

  if (VIETNAMESE_DIACRITICS_REGEX.test(text)) {
    return "vi-VN";
  }

  const words = text.toLowerCase().match(/[\p{L}0-9]+/gu) || [];
  if (words.length > 0) {
    let viCount = 0;
    for (const w of words) {
      if (VIETNAMESE_UNACCENTED_TOKENS.has(w)) {
        viCount += 1;
      }
    }
    if (viCount / words.length >= 0.4) {
      return "vi-VN";
    }
  }

  return "en-US";
}

const TECHNICAL_CUE_MAP: Record<string, string> = {
  err_no_person_detected: "Không thấy bạn trong khung hình, hãy đứng vào giữa camera",
  err_low_keypoint_visibility:
    "Thiếu khớp vai hoặc hông, hãy lùi ra xa để camera thấy rõ toàn thân",
  err_missing_landmarks:
    "Thiếu các khớp quan trọng, hãy lùi ra xa để toàn thân nằm gọn trong khung hình",
  err_rule_not_configured: "Đang tải quy tắc bài tập, vui lòng chờ trong giây lát",
  err_insufficient_rep_travel: "Biên độ động tác chưa đủ, hãy thực hiện hết tầm chuyển động",
  err_incorrect_depth: "Độ sâu chưa đủ, hãy hạ thấp thêm một chút",
  err_prereq_violation: "Tư thế chuẩn bị chưa đúng, hãy vào đúng tư thế trước khi tập",
  signed_hip_y_diff: "Võng lưng hoặc chổng mông quá cao, hãy siết chặt cơ bụng",
  knee_angle: "Đầu gối chưa đạt độ sâu chuẩn, hãy hạ thấp thêm một chút",
  elbow_angle: "Góc khuỷu tay chưa chuẩn, hãy điều chỉnh góc gập tay",
  hip_angle: "Góc gập hông chưa chuẩn, hãy giữ thẳng trục người",
  torso_angle: "Thân người ngả quá nhiều, hãy giữ ngực mở và lưng thẳng",
  spine_alignment: "Lưng đang bị cong, hãy giữ thẳng cột sống",
  knee_valgus: "Đầu gối đang bị sụp vào trong, hãy mở đầu gối hướng theo mũi chân",
  err_knee_valgus: "Đầu gối đang bị sụp vào trong, hãy mở đầu gối hướng theo mũi chân",
  knee_over_toe: "Đầu gối vượt quá mũi chân, hãy đẩy hông ra sau",
  err_knee_over_toe: "Đầu gối vượt quá mũi chân, hãy đẩy hông ra sau",
  incomplete_rom: "Biên độ chuyển động chưa đủ, hãy hoàn thành hết tầm động tác",
  fast_eccentric: "Xuống quá nhanh, hãy kiểm soát chuyển động chậm lại",
  asymmetry: "Chuyển động hai bên không đều, hãy giữ cân bằng hai bên",
  alignment: "Lệch trục tư thế, hãy điều chỉnh lại vị trí thân người",
  head_position: "Đầu đang cúi hoặc ngửa quá mức, hãy giữ cổ thẳng tự nhiên",
  foot_placement: "Vị trí đặt chân chưa vững, hãy điều chỉnh khoảng cách hai bàn chân",
};

const ENGLISH_PHRASE_TRANSLATIONS: Record<string, string> = {
  "keep back flat": "Giữ lưng thẳng",
  "keep your back flat": "Giữ lưng thẳng",
  "keep back straight": "Giữ lưng thẳng",
  "keep your back straight": "Giữ lưng thẳng",
  "chest up": "Ưỡn ngực lên",
  "core engaged": "Gồng chặt cơ bụng",
  "keep core engaged": "Gồng chặt cơ bụng",
  "knees out": "Mở rộng đầu gối theo hướng mũi chân",
  "knees caving in": "Đầu gối đang bị sụp vào trong, hãy mở gối ra",
  "hip too low": "Hông bị sụp quá thấp, nâng nhẹ hông lên",
  "hip too high": "Hông bị chổng quá cao, hạ nhẹ hông xuống",
  "breathe out": "Thở ra",
  "breathe in": "Hít vào",
  "rep completed": "Hoàn thành lần tập",
  "good rep": "Tốt lắm",
  "take a rest": "Hãy nghỉ ngơi",
};

const TECHNICAL_CUE_MAP_EN: Record<string, string> = {
  err_no_person_detected: "No person detected, please step into the camera frame",
  err_low_keypoint_visibility:
    "Shoulders or hips are not visible, please step back so your full body is in frame",
  err_missing_landmarks:
    "Key body joints are out of view, please step back to keep your full body in frame",
  err_rule_not_configured: "Exercise rules are loading, please wait a moment",
  err_insufficient_rep_travel: "Range of motion is too short, complete the full movement",
  err_incorrect_depth: "Not deep enough, lower a little further",
  err_prereq_violation: "Starting posture is off, get into the proper setup position",
  signed_hip_y_diff: "Keep your hips aligned and engage your core",
  knee_angle: "Lower a little deeper to reach full depth",
  elbow_angle: "Adjust your elbow angle for proper alignment",
  hip_angle: "Adjust your hip hinge and keep your body aligned",
  torso_angle: "Keep your chest open and your back straight",
  spine_alignment: "Keep your spine neutral and avoid rounding your back",
  knee_valgus: "Your knees are caving in, push them out over your toes",
  err_knee_valgus: "Your knees are caving in, push them out over your toes",
  knee_over_toe: "Push your hips back to keep your knees behind your toes",
  err_knee_over_toe: "Push your hips back to keep your knees behind your toes",
  incomplete_rom: "Complete the full range of motion",
  fast_eccentric: "Slow down and control the lowering phase",
  asymmetry: "Keep both sides balanced and even",
  alignment: "Realign your posture",
  head_position: "Keep your neck neutral and aligned with your spine",
  foot_placement: "Adjust your foot stance for better stability",
};

// Maps or translates raw BE codes/phrases to natural spoken feedback
export function mapCueToSpokenText(raw: string, targetLang: "vi" | "en" = "vi"): string {
  if (!raw || typeof raw !== "string") {
    return "";
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return "";
  }

  const sanitized = trimmed
    .replace(/^[0-9><=-]+\s*(cm|deg|°)?:\s*/i, "")
    .replace(/^rule[-_]/i, "")
    .trim();

  const lowerKey = sanitized.toLowerCase().replace(/\s+/g, "_");
  if (targetLang === "vi" && TECHNICAL_CUE_MAP[lowerKey]) {
    return TECHNICAL_CUE_MAP[lowerKey];
  }
  if (targetLang === "en" && TECHNICAL_CUE_MAP_EN[lowerKey]) {
    return TECHNICAL_CUE_MAP_EN[lowerKey];
  }

  let lowerSentence = sanitized.toLowerCase();
  while (lowerSentence.length > 0 && ".,!?;:".includes(lowerSentence[lowerSentence.length - 1])) {
    lowerSentence = lowerSentence.slice(0, -1);
  }
  if (targetLang === "vi" && ENGLISH_PHRASE_TRANSLATIONS[lowerSentence]) {
    return ENGLISH_PHRASE_TRANSLATIONS[lowerSentence];
  }

  if (
    detectLanguage(sanitized) === "vi-VN" ||
    (sanitized.includes(" ") && !sanitized.includes("_"))
  ) {
    return sanitized;
  }

  if (sanitized.includes("_") || sanitized.includes("-")) {
    const cleanWord = sanitized.replace(/[-_]/g, " ").toLowerCase();
    return targetLang === "vi" ? `Lỗi tư thế: ${cleanWord}` : `Form issue: ${cleanWord}`;
  }

  return sanitized;
}

let lastErrorFinishedTime = 0;
let activeErrorPlaying = false;
let activePrerecordedAudio: HTMLAudioElement | null = null;
let prerecordedPlayToken = 0;

export function playPrerecordedAudio(
  url: string | null | undefined,
  options: {
    priority?: "error" | "normal";
    cooldownGapSec?: number;
    onEnd?: () => void;
  } = {},
): boolean {
  const isErrorPriority = options.priority === "error";
  const handleFailure = () => {
    if (isErrorPriority) {
      playSyntheticCueTone("warning");
    }
    options.onEnd?.();
  };

  if (typeof window === "undefined" || !url) {
    handleFailure();
    return false;
  }

  const now = Date.now();
  if (isErrorPriority) {
    const gapMs = (options.cooldownGapSec ?? 1.5) * 1000;
    if (activeErrorPlaying || now - lastErrorFinishedTime < gapMs) {
      return false;
    }
  }

  try {
    if (!activePrerecordedAudio) {
      activePrerecordedAudio = new Audio();
    }
    const audioEl = activePrerecordedAudio;
    audioEl.pause();
    audioEl.currentTime = 0;

    activeErrorPlaying = isErrorPriority;
    prerecordedPlayToken += 1;
    const playToken = prerecordedPlayToken;

    // A newer cue or cancelAllSpeech() bumps the token; the interrupted cue must stay silent.
    let settled = false;
    const isCurrent = () => !settled && playToken === prerecordedPlayToken;
    const failOnce = () => {
      if (!isCurrent()) {
        return;
      }
      settled = true;
      if (isErrorPriority) {
        activeErrorPlaying = false;
      }
      handleFailure();
    };

    void resolveCachedAudioUrl(url).then((resolvedSrc) => {
      if (!isCurrent()) {
        return;
      }
      audioEl.src = resolvedSrc;
      audioEl.volume = 1.0;

      audioEl.onended = () => {
        if (!isCurrent()) {
          return;
        }
        settled = true;
        if (isErrorPriority) {
          activeErrorPlaying = false;
          lastErrorFinishedTime = Date.now();
        }
        options.onEnd?.();
      };
      audioEl.onerror = failOnce;

      void audioEl.play().catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        failOnce();
      });
    });
    return true;
  } catch {
    if (isErrorPriority) {
      activeErrorPlaying = false;
    }
    handleFailure();
    return false;
  }
}

export function cancelAllSpeech(): void {
  activeErrorPlaying = false;
  lastErrorFinishedTime = 0;
  prerecordedPlayToken += 1;
  if (activePrerecordedAudio) {
    try {
      activePrerecordedAudio.onended = null;
      activePrerecordedAudio.onerror = null;
      activePrerecordedAudio.pause();
      activePrerecordedAudio.currentTime = 0;
      activePrerecordedAudio.src = "";
    } catch {
      // Ignore
    }
  }
}
