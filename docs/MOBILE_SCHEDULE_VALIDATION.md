# Mobile: kế hoạch và chỉnh sửa buổi tập

Checkpoint ngày 01/12/2026. Phần mobile dùng RPC hiện có; bản sửa start backend được pin tại `3edadf05a71d0484b2dd24bc95a1e694e85196e2`. Không đổi schema hoặc runtime mobile, không thêm dependency.

## Luồng đã triển khai

- Từ roadmap mở chi tiết session plan, xem prescription theo warm-up/main/cool-down, mục tiêu và thời gian nghỉ, mở hướng dẫn từng bài.
- Bắt đầu bằng `StartWorkoutSession(plan_id)` sau khi đọc lại kế hoạch và phiên đang chạy. `StartScheduledWorkoutSession` nhận ID của execution session đã tồn tại, không nhận session-plan ID.
- Cùng kế hoạch thì tiếp tục phiên đang chạy; khác kế hoạch thì hiển thị lựa chọn tiếp tục, không tự dừng hoặc thay thế. Phản hồi bắt đầu bị mất được đối chiếu qua phiên đang chạy, không tự gửi lại.
- Màn hình schedule đọc check-in thật: ease/keep cho missed streak, đổi ngày theo `move_options`, bỏ slot chỉ khi `can_remove`. Câu trả lời chưa rõ được khóa và cho đọc lại trạng thái.
- Yêu cầu regenerate dùng preference hiện tại, reason tối đa 64 ký tự theo giới hạn backend. Phản hồi thành công chỉ báo nhận yêu cầu: backend có thể đánh dấu xử lý trễ thay vì đổi lịch ngay.
- Sửa set thủ công giữ version ở thời điểm mở editor và đọc lại trước khi ghi CAS. Version thay đổi thì từ chối; nháp chưa xác nhận vẫn giữ nguyên để đối chiếu. Khóa double tap có phân biệt version, không chỉ payload.
- Set có form score/rep AI không được ghi đè trong editor thủ công. Nháp editable chỉ bị xóa sau lựa chọn discard tường minh; không xóa bản server.
- Đồng hồ nghỉ bắt đầu sau khi xác nhận set mới và có nút nghỉ giữa bài. Dùng deadline để không phụ thuộc số tick JS khi background; dừng interval khi hết giờ hoặc unmount.

## Kiểm chứng và phạm vi bằng chứng

`pnpm exec vitest run tests/mobile --maxWorkers=2`, `pnpm typecheck:mobile` và `pnpm audit:mobile` kiểm tra controller, luồng React với fixture Protobuf tổng hợp, SQLite hiện có và ranh giới portable. Các test không chứng minh native UI hoặc nghiệp vụ chạy trên VPS.

Kết quả pipeline và APK của checkpoint ghi tại `E:/LEARN/a/scratch/fitai-mobile-schedule/validation.txt`. Các artifact của checkpoint trước được giữ riêng, không ghi đè.

Bản sửa backend start được kiểm tra riêng tại `E:/LEARN/a/scratch/fitai-mobile-start/validation.txt`: 504 test module và 3.075 test toàn backend pass, gồm PostgreSQL cạnh tranh, outbox và gRPC qua module thật. Frontend có test giữ nguyên lỗi `AlreadyExists` cho plan đã kết thúc và không tự replay. Không build lại APK chỉ vì đổi pin; schema và code mobile không đổi trong bản sửa server.

## Phần còn thiếu

- HTTPS/H2 đã có trên VPS và public native/Connect GetJWKS pass; login/refresh, bidi và bắt đầu/sửa set đồng thời giữa web/mobile thật chưa nghiệm thu. Gateway/Core mới chưa rollout; xem `gym-companion/infra/gateway/tls/OPERATIONS.md`.
- Backend local đã nối validator quyền sở hữu/pending qua Coaching, khóa start theo người dùng và kiểm tra execution đã kết thúc. Cần rollout bản sửa và nghiệm thu thực tế trước khi đóng gate này. Bằng chứng và giới hạn atomicity ở `gym-companion/internal/workout_execution/tests/WORKOUT_START_TESTS.md`; chưa triển khai trên VPS.
- Chưa có ghi thời lượng cho timed exercise. Không gán giây vào trường repetitions để giả lập hỗ trợ.
- Chưa có camera AI, âm thanh khi nghỉ và phục hồi đồng hồ qua lần đóng app. Đồng hồ nghỉ là reminder dùng thời gian thiết bị, không phải số đo inference.
- Nội dung editor chưa bấm giữ/lưu chỉ ở bộ nhớ màn hình. Start/check-in/regeneration chưa có pending intent bền vững qua crash; app không tự replay.
- Thay đổi lịch là các thao tác server hiện hỗ trợ: sửa availability qua health profile, trả lời check-in và yêu cầu regenerate. Chưa có API kéo một buổi bất kỳ sang một ngày bất kỳ.
- Toàn bộ phạm vi sản phẩm còn lại tiếp tục theo `MOBILE_ACCEPTANCE.md`; đây chưa phải nghiệm thu hoàn tất mobile.
