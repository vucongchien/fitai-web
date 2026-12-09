# Audio Cooldown Unit Tests (`audio-cooldown.test.tsx`)

## Mục lục

1. [Dialogue `audio_cooldown_seconds` resolution](#1-dialogue-audio_cooldown_seconds-resolution)
2. [`useAudioCoach` post-speech cooldown](#2-useaudiocoach-post-speech-cooldown)
3. [`playPrerecordedAudio` error cooldown](#3-playprerecordedaudio-error-cooldown)

---

## 1. Dialogue `audio_cooldown_seconds` resolution

- **Đọc cấu hình từ dialogue JSON**: Xác minh `resolveAudioCooldownSeconds` và `getCooldownForSeverity` trả đúng giá trị `warning` (severity 1) và `danger` (severity 2) từ `audio_cooldown_seconds` trong file `*_dialogue.json`.
- **Bỏ qua `audio_cooldown_seconds` trong rule JSON**: Xác minh `parseMotionRule` không còn đọc hay gắn `audioCooldownSeconds` từ file rule; cấu hình cooldown chỉ được đọc từ `*_dialogue.json`.
- **Fallback mặc định**: Khi `audio_cooldown_seconds` bị thiếu hoặc không hợp lệ (`< 0`, `NaN`), hệ thống rơi về mặc định `{ warning: 3.0, danger: 1.5 }`.

## 2. `useAudioCoach` post-speech cooldown

- **Chặn lời nói thứ 2 khi lời nói thứ 1 đang phát và trong thời gian cooldown sau khi phát xong**:
  1. Phát lời nói thứ 1 (`ERR_A`, `warning`, cooldown `3.0s`).
  2. Trong lúc lời nói thứ 1 đang phát, gọi `playCue` cho lỗi khác (`ERR_B`, `danger`, cooldown `1.5s`) -> bị chặn, không đưa vào hàng đợi để spam ngay sau đó.
  3. Lời nói thứ 1 kết thúc (`onended`) -> không có lời nói nào bị phát bù.
  4. Sau `1.0s` kể từ lúc kết thúc (`< 1.5s`) -> lời nói thứ 2 vẫn bị chặn.
  5. Sau `1.6s` kể từ lúc kết thúc (`>= 1.5s` nhưng `< 3.0s`) -> lỗi `warning` (`3.0s`) vẫn bị chặn, còn lỗi `danger` (`1.5s`) được phép phát.
- **Reset cooldown khi gọi `stopCues()`**: Khi kết thúc set hoặc dừng audio, cooldown được reset để set tiếp theo phát ngay không bị kẹt.

## 3. `playPrerecordedAudio` error cooldown

- **Chặn chồng lấn & giữ khoảng nghỉ cho error-priority audio**:
  - Khi audio lỗi thứ 1 đang phát, audio lỗi thứ 2 bị chặn (`return false`).
  - Sau khi audio lỗi thứ 1 kết thúc, audio lỗi thứ 2 bị chặn trong khoảng `cooldownGapSec` và chỉ phát được sau khi hết khoảng nghỉ.
