# Mobile: dinh dưỡng, tiến độ và hồ sơ

Checkpoint ngày 01/12/2026. Giữ font Anybody/Atkinson, bảng màu và cách đặt tiêu đề của web. Không thêm thư viện hoặc thay đổi runtime; client mới dùng cùng transport native gRPC hiện có.

## Phạm vi

- Menu ngày, công thức, tạo menu và cập nhật theo nguyên liệu; thao tác tạo chỉ chạy khi người dùng yêu cầu.
- Ghi một khẩu phần với calories/macros tường minh; chỉ xác nhận khi server trả `success` và ID. Thời điểm ghi do backend quyết định.
- Lịch sử bữa ăn với khoảng ngày UTC bao gồm cả ngày đầu/cuối, lỗi/rỗng/loading và kéo để cập nhật.
- Dị ứng thực phẩm, đặt giờ ăn và insight tuần bằng hợp đồng sinh sẵn. Không dùng dữ liệu mẫu khi server thiếu dữ liệu.
- Lịch sử tập tải 20 buổi/lần, mở summary hiện có; số đo cân nặng/body fat; cập nhật tên và điều hướng tới thiết lập sức khỏe.
- Backend sửa `GetNutritionHistory` để tôn trọng `start_date`/`end_date`, trả `InvalidArgument` khi sai và trả thời điểm RFC3339 UTC có múi giờ. Không đổi schema Protobuf.

## Kiểm chứng

Kết quả lệnh và artifact cuối cùng được ghi tại `E:/LEARN/a/scratch/fitai-mobile-nutrition/validation.txt`. Test dữ liệu dùng fixture Protobuf tổng hợp, không thay thế nghiệm thu nghiệp vụ trên VPS. Kiểm tra Android với fixture transport chỉ chứng minh điều hướng, hiển thị, xử lý lỗi và nhập liệu trong phạm vi đã chụp.

## Giới hạn còn lại

- Không có endpoint HTTPS/VPS đã kiểm chứng hoặc thiết bị thật; chưa nghiệm thu dữ liệu dinh dưỡng, AI menu, insight và số đo qua production gateway.
- Bữa ăn/số đo chưa có idempotency key phía server. App không tự retry mutation, khóa form khi kết quả chưa rõ và yêu cầu xem lại lịch sử; khóa chỉ sống trong màn hình. Đóng màn hình/app làm mất khóa và phần nhập chưa gửi. Chưa được coi là hoàn tất phục hồi sau crash cho các luồng này.
- API hiện chưa đọc giờ ăn đã lưu; các ô trống chỉ là thay đổi mới, không phải giờ hiện tại. Các giờ bỏ trống được giữ nguyên bởi repository backend.
- Backend số đo hiện chưa truyền chiều cao vào bản ghi lịch sử mới; màn hình này chỉ ghi cân nặng và body fat, không giả lập chiều cao. Sửa số đo chiều cao và chấn thương đầy đủ còn trong phạm vi tiếp theo.
- Chưa có upload ảnh đại diện/tiến độ, biểu đồ, achievement/social/challenge/push, đăng nhập provider/OTP/reset password, AI camera và các phần còn lại trong `MOBILE_ACCEPTANCE.md`.
- APK preview dùng debug signing; không phải bản phát hành production. Mục tiêu 30 MB chỉ để tham khảo.
