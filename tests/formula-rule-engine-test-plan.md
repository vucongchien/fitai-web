# Formula-Driven Rule Engine & Bilingual Dialogue Test Plan

## Mục lục

1. [FormulaEngine AST Interpreter (`tests/unit/formula-engine.test.ts`)](#1-formulaengine-ast-interpreter)
2. [Bilingual Dialogue Resolver (`tests/unit/voice-coaching-dialogues.test.ts`)](#2-bilingual-dialogue-resolver)
3. [Edge Referee v2 Lifecycle (`tests/unit/edge-referee.test.ts` & `tests/unit/webtransport-e2e-session.test.ts`)](#3-edge-referee-v2-lifecycle)

---

## 1. FormulaEngine AST Interpreter

- Tính góc 3 điểm (`dot`, `norm`, `acos`, `clamp`, `rad2deg`, `angle3p`) chính xác ở 90° và 180°.
- Chọn bên rõ hơn trong chế độ `side_mode: "best_conf"` thông qua `mirror_joints`.
- Chế độ `side_mode: "midpoint"` và tự động chuyển sang `fallback_joints` + `fallback_mirror_joints` khi khớp chính bị che khuất.
- Biểu thức ternary `(cond) ? a : b` và `lerp_y` cho phát hiện võng lưng / chổng mông (Plank).
- Hỗ trợ mảng vector `[0, -1]`, biến ngữ cảnh `baseline_y[idx]` và `facing_dir`.
- Chặn an toàn các định danh và hàm không được phép (`eval`, `window`, hàm lạ).
- Biên dịch và thực thi thành công 100% công thức `compute.formula` của toàn bộ 12 bài tập v2 trong `public/models/rules/*_rule.json`.

## 2. Bilingual Dialogue Resolver

- Lấy `display_name` theo đúng ngôn ngữ người dùng (`vi` / `en`).
- Tra cứu câu nhắc lỗi theo mã Enum (`ERR_*`), mức độ (`warning` / `danger`), phong cách (`normal` / `strict` / `gentle`), và ngôn ngữ (`vi` / `en`) qua `resolveDialogue` và `resolveVoiceFeedbackCueText`.
- Xác minh toàn bộ `error_code` trong cả 12 file `public/models/rules/*_rule.json` đều ánh xạ được sang câu nhắc `vi` và `en` hợp lệ trong `public/models/dialogue/*_dialogue.json`.

## 3. Edge Referee v2 Lifecycle

- Xác minh đếm rep Squat (kể cả khi đổi bên camera trái/phải), phát hiện `ERR_TORSO_FORWARD_LEAN` và đổi ngôn ngữ/phong cách trực tiếp (`setLang` / `setStyle`).
- Cảnh báo `ERR_INCORRECT_DEPTH` khi thực hiện nửa rep mà không đếm rep.
- Tính giờ Plank (chuyển từ đứng sang nằm ngang -> đếm giây -> tạm dừng khi võng hông `ERR_HIP_SAG_ANGLE` -> tiếp tục đếm khi chỉnh form).
- Kiểm tra `required_rep_travel` (chặn Push-up giả không có biên độ hạ vai `ERR_INSUFFICIENT_REP_TRAVEL`).
- Kiểm tra chuẩn hóa tọa độ đẳng hướng (`keypointsToSkeletonPoints`) tránh méo góc trên khung hình 16:9 / 4:3.
