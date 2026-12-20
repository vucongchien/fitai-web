# Danh Mục Kịch Bản Kiểm Thử Module Live Workout & Summary

- AI Coach hiển thị nguyên văn `reasoning` của đề xuất ad-hoc. Khi áp dụng kế hoạch, thời gian nghỉ và RPE mục tiêu của mỗi bài được giữ theo lựa chọn trên màn hình.
- Đồng hồ bài tập theo thời lượng tạm dừng khi mở Confirm Set. Quay lại bài tập tiếp tục từ số giây còn lại.
- `tests/component/achievement-celebration.test.tsx` xác nhận huy hiệu mới hiện lời chúc mừng riêng. Hai huy hiệu đến liên tiếp được xếp hàng, bản sao được bỏ qua và nút xem mở trang Achievements.

Tài liệu này ghi chép các kịch bản kiểm thử (Test Scenarios) dành cho module **Live Workout Execution & Session Summary**.

---

## 📋 Mục Lục Kịch Bản Kiểm Thử

### 1. `tests/component/workout-summary-flow.test.tsx`

- The completion summary renders the decorative six-pose mascot sprite.

- **Mục tiêu**: Kiểm thử các trạng thái UI và logic dữ liệu của `WorkoutSummaryView` và `SetTimer`.
- **Chi tiết kịch bản**:
  1. `renders report successfully when sessionStorage has report data`:
     - _Mô tả_: Lưu một `SessionReport` chuẩn vào `sessionStorage` bằng `reportStorageKey`.
     - _Kỳ vọng_: Component render tiêu đề "Session complete.", hiển thị đúng 6 sets, 1,500 kg volume, 7.5 RPE, và PR bài tập "Barbell Squat".
  2. `renders Error State cleanly when sessionStorage has no data (no fake 2160kg report)`:
     - _Mô tả_: Render `WorkoutSummaryView` với `sessionId` không tồn tại trong `sessionStorage`.
     - _Kỳ vọng_: Hiển thị trang báo lỗi "Session Summary Unavailable" kèm nút "Return Home", KHÔNG hiển thị dữ liệu giả 2160kg.
  3. `renders Restart button with RotateCcw icon instead of confusing +10s label`:
     - _Mô tả_: Render component `SetTimer`.
     - _Kỳ vọng_: Nút bấm Reset timer hiển thị nhãn "Restart" đồng bộ với hành vi `onRestart()`.
  4. Màn hoàn thành và hành động sau buổi tập.
     - Báo cáo hợp lệ hiển thị hình trang trí với `alt` rỗng. Màn hình lỗi giữ lối về trang chủ.
     - Màn hoàn thành hiển thị chỉ số tập luyện. Nút `Done` mở màn thưởng của cùng buổi tập.
     - Nút chia sẻ dạng biểu tượng nằm sau `Done` và mở hộp thoại chia sẻ. Khi chia sẻ thành công, biểu tượng xác nhận và liên kết `Done` vẫn mở màn thưởng.
  5. Thưởng khi hoàn thành buổi tập, kiểm tra trong `tests/unit/workout-completion-rewards.test.ts`.
     - XP và FitCoin lấy theo mã buổi tập. Giao dịch chia sẻ hoặc giao dịch của buổi khác không cộng vào số thưởng của buổi hiện tại.
     - Buổi ngắn có thể nhận FitCoin dù chưa đủ số set để nhận XP. Nếu đã nhận thưởng tập luyện trong ngày từ buổi khác, FitCoin của buổi này là 0.
     - Chuỗi chưa cập nhật và sổ cái tạm thời không truy cập được giữ trạng thái chưa xác nhận. Buổi bị hủy không có bản ghi thưởng.
     - Đối chiếu FitCoin theo buổi và lịch sử chuỗi để chỉ chúc mừng khi buổi hiện tại nối chuỗi. Lịch sử chưa đồng bộ giữ trạng thái chờ xác nhận.
  6. Mascot màn thưởng trong `tests/component/workout-completion-rewards.test.tsx`.
     - XP và FitCoins hiện cạnh nhau. Số dư ví và thanh XP ở đầu màn thưởng hiển thị giá trị đã xác nhận. Phần thưởng bằng 0 giữ lời giải thích và không chạy hiệu ứng gửi thưởng.
     - Buổi nối chuỗi có nút Continue mở màn ăn mừng với mascot ngọn lửa. Khi quay về màn thưởng, hiệu ứng gửi XP và FitCoins không chạy lại.
  7. Lên level và huy hiệu mới ở màn thưởng, kiểm tra trong hai file trên và `tests/component/achievement-celebration.test.tsx`.
     - Continue lần lượt mở màn lên level, huy hiệu mới rồi chuỗi ngày. Chỉ màn cuối có lối về trang chủ.
     - Chỉ báo lên level khi XP của chính buổi tập (gồm XP phá kỷ lục trong buổi) vượt mốc level. XP từ hoạt động sau đó không được tính.
     - Chỉ liệt kê huy hiệu mở khóa trong khoảng thời gian của buổi tập. Lỗi tải huy hiệu không chặn phần thưởng khác.
     - Chuỗi ngày đồng bộ chậm vẫn hiện sau màn level hoặc huy hiệu.
     - Mở lại buổi cũ không báo lại. Mỗi huy hiệu chỉ được chúc mừng một lần giữa màn thưởng và push.

---

### 2. `tests/unit/session-flow.test.ts`

- **Mục tiêu**: Kiểm thử logic pure function của State Machine & Timeline (`buildTimeline`, `stepIndexAfterPhase`, `stepIndexAfterExercise`).
- **Kịch bản**: Đảm bảo timeline bài tập xếp theo đúng 3 giai đoạn: Warmup ➔ Main ➔ Cooldown.

---

### 3. `tests/unit/training-load.test.ts`

- Kiểm tra tổng khối lượng, mức gắng sức trung bình và điểm kỹ thuật trung bình từ các hiệp đã lưu.
- Khi chưa có đánh giá hoặc điểm kỹ thuật, kết quả trung bình tương ứng phải để trống. Không suy ra kcal từ khối lượng tạ.

---

### 4. `tests/unit/get-live-session-data.test.ts`

- **Mục tiêu**: Kiểm thử khả năng khởi tạo và fallback mượt mà của `getLiveSessionData` khi offline, khi gRPC gặp 404 NotFound hoặc khi bắt đầu buổi tập Adhoc.
- **Chi tiết kịch bản**:
  1. `returns fallback exercise plan when offline so live session never starts empty`:
     - _Mô tả_: Gọi `getLiveSessionData` khi môi trường offline (gRPC rỗng hoặc lỗi 404).
     - _Kỳ vọng_: Trả về `LiveSessionPlan` có danh sách bài tập fallback hợp lệ (Squat, Pushup, Plank), kèm theo `videoUrl` và `thumbnailUrl` chất lượng cao, đảm bảo người dùng có thể xem video hướng dẫn bất cứ lúc nào.
  2. `parses exerciseIds encoded in adhoc sessionId when starting adhoc workout`:
     - _Mô tả_: Gọi `getLiveSessionData` với `sessionId` mã hóa dạng `adhoc_ex-pushup,ex-plank_1723...`.
     - _Kỳ vọng_: Phân tích và lấy đúng thông tin danh sách bài tập mà người dùng đã chọn trong Adhoc builder kèm đầy đủ URL video demo.

---

### 5. `tests/unit/audio-cues-synthesizer.test.ts`

- **Mục tiêu**: Kiểm thử hệ thống phát âm thanh tổng hợp Web Audio API Chime & Web Speech API Text-To-Speech (TTS).
- **Chi tiết kịch bản**:
  1. `safely executes tone generation without crashing in mock browser environment`: Phát âm thanh chime tone không gây crash ứng dụng.
  2. `safely executes text to speech without crashing in mock browser environment`: Đọc câu thoại hướng dẫn tư thế bằng Web Speech API không bị ngắt rớt.

---

### 6. `tests/unit/workout-grpc-actions.test.ts`

- **Mục tiêu**: Kiểm thử các Server Actions điều phối gRPC Workout Execution (`beginWorkoutSession`, `logWorkoutSet`, `completeWorkoutSession`, `getPersonalRecords`).
- **Chi tiết kịch bản**:
  1. `beginWorkoutSession creates adhoc plan and starts live session`: Tạo plan adhoc và khởi chạy workout session gRPC.
  2. `logWorkoutSet sends set performance to gRPC LogWorkoutSet`: Gửi số rep, weight, RPE, Form Score sang gRPC execution.
  3. `completeWorkoutSession finishes session and returns totals`: Tổng kết buổi tập, tính tổng volume và cập nhật PR.
  4. `getPersonalRecords maps gRPC records to dictionary`: Ánh xạ kỷ lục cá nhân từ gRPC thành Dictionary key-value.

---

### 7. `tests/unit/pose-metrics-timed.test.ts`

- **Mục tiêu**: Kiểm thử tính toán độ lệch hông `signed_hip_y_diff`, kiểm tra form bài tập tĩnh (Plank) và cơ chế tính s (seconds hold) khi đúng/sai nhẹ.
- **Chi tiết kịch bản**:
  1. `detects phase as 'always' for metric: 'none' or thresholds.always`:
     - _Mô tả_: Đọc cấu hình `phase_detection` của `plank.json`.
     - _Kỳ vọng_: Nhận diện đúng phase `"always"` cho bài tập tĩnh không phân biệt start/active rep.
  2. `calculates signedHipYDiff correctly for straight plank pose`:
     - _Mô tả_: Truyền keypoints vai, hông, cổ chân nằm trên cùng một đường thẳng.
     - _Kỳ vọng_: Trả về độ lệch hông bằng `0`.
  3. `evaluates Plank rules for Warning (severity 1) and Danger (severity 2)`:
     - _Mô tả_: Đánh giá posture đối với các mức độ võng hông.
     - _Kỳ vọng_: Hông thẳng -> `Correct` (no error); Hông võng nhiều -> phát hiện lỗi `Danger` (`severity: 2`) và đưa ra câu cảnh báo chỉnh tư thế.

---

### 8. `tests/unit/voice-coaching-dialogues.test.ts`

- **Mục tiêu**: Kiểm thử truy xuất câu thoại hướng dẫn tư thế theo `dialogues_url` (voice_coaching) và khớp phong cách huấn luyện (`normal`, `strict`, `gentle`).
- **Chi tiết kịch bản**:
  1. `selects correct gentle warning dialogue for Plank signed_hip_y_diff`: Lấy đúng câu nhắc nhở nhẹ nhàng khi hông hơi võng ở bài Plank.
  2. `selects correct strict danger dialogue for Plank signed_hip_y_diff`: Lấy đúng câu cảnh báo nghiêm khắc khi võng lưng quá nặng nguy cơ đau thắt lưng.
  3. `selects normal style as default when style is normal`: Lấy câu thoại mặc định phong cách Normal.

---

## 🚀 Hướng Dẫn Chạy Test

```bash
# Chạy toàn bộ unit test live session, audio cues, timed plank, dialogues & workout actions
pnpm vitest run tests/unit/voice-coaching-dialogues.test.ts tests/unit/pose-metrics-timed.test.ts tests/unit/get-live-session-data.test.ts tests/unit/audio-cues-synthesizer.test.ts tests/unit/workout-grpc-actions.test.ts
```
