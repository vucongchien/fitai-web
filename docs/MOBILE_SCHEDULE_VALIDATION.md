# Mobile: kế hoạch và chỉnh sửa buổi tập

Checkpoint ngày 01/12/2026. Chỉ thay đổi `fitai-web`; dùng các RPC đã được pin ở backend `52d6694e2dd140b57e7327c71448ea0ea93af740`. Không đổi schema hoặc runtime, không thêm dependency.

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

## Phần còn thiếu

- HTTPS/H2 trên VPS và nghiệm thu bắt đầu/sửa set đồng thời giữa web/mobile thật.
- Backend `internal/workout_execution/module.go` hiện truyền `nil` vào `DailyWorkoutPlanClient` khi khởi tạo start handler. Cần nối validator quyền sở hữu kế hoạch phía server trước nghiệm thu; kiểm tra phía mobile không thay thế quyền truy cập server. Đồng thời cần kiểm tra quy tắc bắt đầu lại một plan đã kết thúc khi trạng thái Coaching đang cập nhật trễ.
- Chưa có ghi thời lượng cho timed exercise. Không gán giây vào trường repetitions để giả lập hỗ trợ.
- Chưa có camera AI, âm thanh khi nghỉ và phục hồi đồng hồ qua lần đóng app. Đồng hồ nghỉ là reminder dùng thời gian thiết bị, không phải số đo inference.
- Nội dung editor chưa bấm giữ/lưu chỉ ở bộ nhớ màn hình. Start/check-in/regeneration chưa có pending intent bền vững qua crash; app không tự replay.
- Thay đổi lịch là các thao tác server hiện hỗ trợ: sửa availability qua health profile, trả lời check-in và yêu cầu regenerate. Chưa có API kéo một buổi bất kỳ sang một ngày bất kỳ.
- Toàn bộ phạm vi sản phẩm còn lại tiếp tục theo `MOBILE_ACCEPTANCE.md`; đây chưa phải nghiệm thu hoàn tất mobile.
