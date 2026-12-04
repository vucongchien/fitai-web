# FITAI mobile: phạm vi và nghiệm thu

Mục tiêu sản phẩm: ứng dụng Android cung cấp các chức năng dành cho người tập hiện có trong `fitai-web`. Giữ backend Go và các hợp đồng sinh từ Protobuf. Không chuyển landing, guides, lab, SEO, admin hoặc partner sang mobile. Đăng nhập và mở lời mời thử thách vẫn nằm trong phạm vi dù route web thuộc `(public)`.

Ngày xác lập: 01/12/2026. Cập nhật theo yêu cầu ngày 02/12/2026: deadline đích cuối là **03/12/2026, 23:59 (Asia/Ho_Chi_Minh, UTC+7)** cho toàn bộ phạm vi client bên dưới. Ưu tiên hoàn thiện chức năng và đóng gói; giữ kiểm tra bắt buộc, không thêm vòng polish hoặc benchmark không cần thiết. Mốc đích không thay thế bằng chứng nghiệm thu: phần phụ thuộc thiết bị, signing/provider hoặc chưa đo phải được ghi rõ.

## Danh sách nghiệm thu chức năng

| Nhóm         | Route web đối chiếu                                                                                                  | Bằng chứng cần có trên mobile                                                                              |
| ------------ | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Tài khoản    | `/login`, `/auth/*`                                                                                                  | Đăng nhập thật, khôi phục và hết hạn phiên, đăng xuất; các phương thức đăng nhập/khôi phục được web hỗ trợ |
| Onboarding   | `/onboarding`                                                                                                        | Gửi hồ sơ, mục tiêu, điều kiện an toàn và tạo kế hoạch bằng API thật                                       |
| Home         | `/home`                                                                                                              | Hiển thị dữ liệu tài khoản và điều hướng đến hành động tiếp theo                                           |
| Kế hoạch     | `/roadmap`, `/schedule`, `/roadmap/[sessionPlanId]`                                                                  | Xem kế hoạch, lịch, chi tiết và thao tác thay đổi được web hỗ trợ                                          |
| Bài tập      | `/search`, `/search/exercises/[exerciseId]`                                                                          | Tìm/lọc, xem hướng dẫn và chọn bài                                                                         |
| Tập luyện    | `/workouts/adhoc`, `/workouts/live/[sessionId]`                                                                      | Tạo/bắt đầu buổi tập, nhập tay, camera AI, nghỉ, log set và xử lý gián đoạn                                |
| Kết thúc tập | `/workouts/live/[sessionId]/summary`, `/stopped`                                                                     | Hoàn thành/hủy, đọc kết quả từ backend; không báo lưu thành công khi chưa có xác nhận                      |
| Dinh dưỡng   | `/nutrition`, `/nutrition/[slot]`                                                                                    | Xem kế hoạch và ghi bữa ăn theo các thao tác hiện có trên web                                              |
| Tiến độ      | `/progress`                                                                                                          | Dữ liệu lịch sử và thống kê tương ứng web                                                                  |
| Hồ sơ        | `/profile`, `/settings`                                                                                              | Xem/sửa hồ sơ và cài đặt được backend hỗ trợ                                                               |
| Thành tích   | `/profile/badges`, `/leaderboard`                                                                                    | Hiển thị huy hiệu và xếp hạng thật                                                                         |
| Cộng đồng    | `/community`, `/community/posts/[postId]`, `/community/users/[userId]`, `/profile/friends`                           | Feed, bài viết, bình luận, tương tác và quan hệ người dùng theo quyền hiện có                              |
| Thử thách    | `/challenge`, `/challenge/invite`, `/challenge/invite/[code]`, `/challenge/[matchId]`, `/challenge/[matchId]/result` | Mời/tham gia, kết nối thi đấu, diễn biến và kết quả; deep link còn hoạt động sau đăng nhập                 |
| Thông báo    | `/notifications`                                                                                                     | Danh sách, trạng thái đã đọc và mở đúng đích; push theo khả năng hiện có của web/backend                   |

Mỗi nhóm phải có Loading, Error, Empty và dữ liệu thật. Hoàn thành chức năng được tính bằng kịch bản nghiệp vụ, không bằng việc chỉ tạo route hoặc màn hình. Các thao tác ghi có kết quả không rõ ràng không được tự động gửi lại khi backend chưa bảo đảm idempotency.

## Ngưỡng kỹ thuật cần kiểm chứng

| Tiêu chí               | Ngưỡng                                                               | Bằng chứng nghiệm thu                                                                                     |
| ---------------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Tải app ban đầu        | Mục tiêu tham khảo ≤30.000.000 byte, không kèm model; được phép vượt | Đo bản production AAB theo thiết bị để theo dõi; không dùng kích thước làm gate chặn triển khai           |
| Model mặc định         | ≤15.000.000 byte                                                     | Kích thước và SHA-256 đối chiếu file tải; file được giữ qua lần mở app tiếp theo                          |
| Inference              | ≥15 frame/giây; p95 ≤150 ms                                          | Mỗi lần đo 10 phút trên máy Android thật 6 GB RAM; ghi rõ model, bản release, thiết bị và phạm vi latency |
| Độ ổn định             | 3 lần đo liên tiếp không crash                                       | Logcat và báo cáo của từng lần đo                                                                         |
| Độ chính xác rep       | Sai lệch ≤1 rep mỗi clip 20 rep; đứng yên/mất người không tăng rep   | Ít nhất 10 clip có nhãn cho mỗi bài được bật AI; chưa có số liệu thì chưa được tuyên bố đạt               |
| Độ chính xác thời gian | Sai lệch ≤1 giây mỗi 60 giây                                         | Clip có mốc bắt đầu/kết thúc chuẩn cho bài tính thời gian                                                 |

Tách riêng download size, installed size, model/cache, RAM, latency, FPS và pin. Emulator có thể xác nhận điều hướng và UI, nhưng không chứng minh hiệu năng trên thiết bị thật.

## Kiểm chứng cục bộ và CI

1. Dùng checkout backend khớp revision trong [contracts.lock.json](../contracts.lock.json). Chạy `pnpm proto:check` để đối chiếu Protobuf.
2. Stage thay đổi cần review rồi chạy `pnpm precommit` và `pnpm check:mobile`. `pnpm precommit` không chạy kiểm tra mobile; `pnpm check:mobile` dùng chung với [workflow kiểm tra Android](../.github/workflows/mobile.yml).
3. Dùng JDK 21 để build APK release preview. Chạy `scripts/check-android-artifact.py` để kiểm tra căn chỉnh 16 KB, sau đó cài APK vào emulator Android API 35 và mở app.
4. Dùng variant e2e cùng CA cục bộ để chạy `scripts/run-mobile-native-check.py`. Fixture kiểm TLS/HTTP/2, gRPC native, UTF-8, bidi, hủy stream và khôi phục SecureStore/SQLite. Workflow Android có cách khởi động fixture.

| Phần cần nghiệm thu         | Tài liệu                                                                                  |
| --------------------------- | ----------------------------------------------------------------------------------------- |
| Transport, APK và thiết bị  | [Native Android](MOBILE_NATIVE_VALIDATION.md)                                             |
| Điều hướng và giao diện     | [UI alignment](MOBILE_UI_ALIGNMENT.md)                                                    |
| Hồ sơ và thiết lập ban đầu  | [Onboarding](MOBILE_ONBOARDING_VALIDATION.md)                                             |
| Lịch tập và buổi tập        | [Schedule](MOBILE_SCHEDULE_VALIDATION.md) · [Essentials](MOBILE_ESSENTIALS_VALIDATION.md) |
| Bữa ăn và dinh dưỡng        | [Nutrition](MOBILE_NUTRITION_VALIDATION.md)                                               |
| Cộng đồng và quyền truy cập | [Social](MOBILE_SOCIAL_VALIDATION.md)                                                     |
| Thành tích và thông báo     | [Activity](MOBILE_ACTIVITY_VALIDATION.md)                                                 |

## Nghiệm thu trước rollout

- Phát hành cặp backend/client theo revision đã xác minh. Chạy migration workout set version, duration, OTP và nhóm lý do huỷ trên staging trước khi cập nhật client.
- Kiểm đăng ký bằng email và số điện thoại có proof OTP, đăng nhập và refresh token. Kiểm phiên tập mới sau huỷ thông thường, giới hạn tập lại khi dừng vì đau, đồng thời ghi set và đọc lại khi mất phản hồi.
- Chạy Arena web và đúng APK trên staging. Kiểm thay người nhận lời mời, hết hạn check-in, reconnect, kết thúc trận và nhận thưởng. Xác nhận gỡ push khi offline trên điện thoại thật.
- Xác minh [workflow phát hành Android](../.github/workflows/mobile-production.yml), environment `mobile-production`, nhánh `main`, reviewer, secrets cấp environment và chứng chỉ ký trước khi tạo AAB. Đo kích thước theo thiết bị từ AAB. Thu số liệu camera/AI trên điện thoại theo các ngưỡng ở trên.
