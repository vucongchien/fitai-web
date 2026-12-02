# FITAI mobile: phạm vi và nghiệm thu

Mục tiêu sản phẩm: ứng dụng Android cung cấp các chức năng dành cho người tập hiện có trong `fitai-web`. Giữ backend Go và các hợp đồng sinh từ Protobuf. Không chuyển landing, guides, lab, SEO, admin hoặc partner sang mobile. Đăng nhập và mở lời mời thử thách vẫn nằm trong phạm vi dù route web thuộc `(public)`.

Ngày xác lập: 01/12/2026. Mốc 29/12/2026 là nghiệm thu luồng lõi và số đo kỹ thuật. Toàn bộ chức năng dưới đây là phạm vi sản phẩm cuối; chưa có đủ bằng chứng để cam kết hoàn thành tất cả trong bốn tuần.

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

Cập nhật ưu tiên 01/12/2026: người dùng cho phép vượt 30 MB; ưu tiên triển khai nhanh, giữ kiến trúc gọn, tránh thêm cơ chế phức tạp chỉ để giảm dung lượng. Mobile bám bố cục, màu sắc và cách tổ chức luồng của web, điều chỉnh điều khiển cho màn hình cảm ứng.

## Mốc kiểm chứng

- 04/12: cố định thiết bị, model, bài tập và baseline.
- 11/12: camera và inference native chạy được; đo chất lượng đếm rep.
- 18/12: luồng đăng nhập → chọn bài → tập → lưu kết quả chạy với backend thật.
- 29/12: báo cáo từng ngưỡng đạt/chưa đạt, có bằng chứng release và thiết bị.

## Trạng thái bằng chứng

- Đã có Expo SDK 57, transport Connect TypeScript dùng gRPC-Java/OkHttp native, SecureStore refresh token, hủy request theo phiên và refresh khi quay lại foreground.
- Đã có màn hình đăng nhập bằng mật khẩu, tìm/xem bài tập, tạo/tiếp tục buổi tập thủ công, ghi set, hoàn thành/dừng và đọc kết quả thật. Luồng này chưa được nghiệm thu end-to-end với VPS.
- Nháp SQLite dùng khóa tài khoản/buổi tập và payload Protobuf. Ghi set luôn lưu ý định trước RPC, đọc lại kết quả kể cả khi mất phản hồi và không tự phát lại thao tác chưa rõ kết quả. Đăng xuất xóa nháp của tài khoản; lỗi xóa được giữ để retry.
- Ghi set dùng RPC riêng `LogWorkoutSetVersioned` và điều kiện version được kiểm tra trong transaction. Server cũ từ chối RPC này; mobile không hạ về cách ghi cũ. Nháp chưa xác nhận chỉ được thử lại khi người dùng chọn, sau khi đọc lại server; nháp xung đột được giữ để người dùng xem và chọn bản server. SQLite chặn ghi đè nháp đang chờ và chỉ xóa đúng nội dung đã đối chiếu.
- Đã bổ sung onboarding 7 bước qua `ProfileService`, đọc hồ sơ đã lưu, kiểm tra ngày sinh/lịch/số đo, lưu từng bước và đối chiếu server khi phản hồi không rõ. Kết thúc hồ sơ đủ dữ liệu yêu cầu tạo kế hoạch; Home đọc trạng thái job, cho yêu cầu/hủy và mở danh sách buổi tập của kế hoạch hiện tại. Các luồng này còn cần nghiệm thu với backend/VPS thật; nháp chưa bấm lưu mới nằm trong bộ nhớ màn hình.
- Đã có chi tiết kế hoạch và bắt đầu/tiếp tục buổi tập từ `plan_id`, đọc lại phiên sau mất phản hồi bắt đầu và giữ riêng phiên đang chạy của kế hoạch khác. Đã nối check-in coach, đổi/bỏ khung giờ theo lựa chọn server và yêu cầu cập nhật lịch. Chưa nghiệm thu nghiệp vụ này qua VPS; cập nhật lịch có thể được backend xử lý trễ.
- Đã có sửa set thủ công bằng version đã đọc, giữ version trong nháp SQLite, chặn ghi đè set AI và giải quyết nháp chưa xác nhận. Đồng hồ nghỉ dùng deadline, cập nhật khi app quay lại foreground; chưa lưu qua lần đóng app, chưa có âm thanh. Bài tập tính thời gian chưa có luồng ghi thời lượng.
- Các màn hình chưa cung cấp đầy đủ tính năng của web. Đã bổ sung đăng ký/OTP/reset và đổi mật khẩu, builder nhiều bài và quản lý chấn thương; xem `MOBILE_ESSENTIALS_VALIDATION.md` để biết giới hạn kiểm chứng và proof OTP phía server. Chưa có social login, thực thi đầy đủ bài tập tính thời gian/camera AI, Community đầy đủ/challenge, push hoặc đầy đủ cài đặt/tiến độ/thành tích. Các chức năng dinh dưỡng và kế hoạch đã nối RPC vẫn cần nghiệm thu với backend thật.
- Camera/ONNX còn là adapter nội bộ; chưa bật AI trong luồng người dùng. Chưa có calibration/khóa người, phục hồi trạng thái referee, chuẩn hóa frame được nghiệm thu hoặc manifest model có phiên bản.
- Gateway đã có test gRPC native TLS/H2 → proxy → service cho bidi và lỗi đóng stream sớm. Các test này chạy local, không thay thế kiểm tra từ Android qua VPS.
- Emulator Android API 35 đã chạy APK arm64 release/R8: đăng nhập qua TLS/gRPC native, bearer/UTF-8, 80 stream bidi tương tác rồi hủy, lỗi server đóng sớm, khôi phục SecureStore/SQLite và dọn dữ liệu khi logout đều pass. Fixture dùng dữ liệu tổng hợp qua proxy thật; đây chưa phải nghiệm thu nghiệp vụ backend/VPS. Đã sửa lỗi `onReady` của RPC gửi một request và lỗi async iterator trên Hermes được phát hiện ở bước này.
- Đã build APK arm64 release với R8 và kiểm tra ELF/ZIP 16 KB. APK local dùng chứng chỉ debug của template; chưa phải bản phát hành có signing/provenance.
- CI đã có kiểm tra hợp đồng pin theo commit, mobile lint/type/test/Metro và native release khi có thay đổi tương ứng. Chưa hoàn thành pipeline EAS release, ký production, rollout/rollback theo digest và kiểm chứng workflow trên GitHub.
- Đã nối thêm dinh dưỡng (menu, pantry, ghi bữa ăn, lịch sử theo ngày UTC, insight, dị ứng và đặt giờ ăn), tiến độ (lịch sử tập có phân trang, ghi/xem số đo) và hồ sơ (đổi tên, mở lại thiết lập sức khỏe). Đây là các luồng RPC đã triển khai, chưa nghiệm thu với VPS thật. Ảnh đại diện/ảnh tiến độ, quản lý đầy đủ chấn thương và biểu đồ vẫn còn thiếu.
- Ghi bữa ăn/số đo không tự gửi lại khi mất phản hồi. Khóa kết quả chưa rõ chỉ tồn tại trong màn hình hiện tại; chưa có nháp bền vững hoặc đối soát qua lần khởi động lại cho hai loại bản ghi này. RPC hiện không có idempotency key. API đọc giờ ăn hiện chưa có, nên màn hình chỉ nhập giờ muốn thay đổi và hiển thị xác nhận từ lần lưu.
- Đã SSH vào VPS theo ủy quyền và triển khai riêng Nginx/Certbot tại `/opt/fitai-tls`. `https://180.93.42.156` có chứng chỉ Let’s Encrypt/IP SAN hợp lệ; kiểm tra từ máy ngoài xác nhận TLS, ALPN `h2`, native GetJWKS (`grpc-status: 0`) và Connect GetJWKS. Cấp staging và gia hạn dry-run pass; timer 6 giờ đã bật, lần chạy service đầu tiên thành công. Không thay đổi DB, firewall, tài khoản hoặc container ứng dụng cũ. Chưa có cảnh báo gia hạn gửi ra ngoài hay điện thoại thật kết nối ADB. Chi tiết vận hành/rollback ở `gym-companion/infra/gateway/tls/OPERATIONS.md`; bằng chứng local ở `scratch/fitai-mobile-start/https-probe.txt`.
- Gateway đang chạy vẫn là bản cũ: nhánh thiếu bearer/giả token nội bộ từ chối đúng quyền nhưng trả JSON/HTTP thay vì framing lỗi gRPC native. HTTPS không đồng nghĩa đã rollout gateway/Core mới; RPC ghi version và bản sửa start vẫn cần triển khai có kiểm soát. Chưa xác nhận login/refresh, ghi buổi tập, bidi hoặc web gRPC-Web/CORS trên VPS.
- Đã bổ sung hộp thông báo/phân trang/đánh dấu đọc, tùy chọn nhận thông báo, XP/streak/FitCoins/huy hiệu và xếp hạng cá nhân. Các luồng dùng generated gRPC client thật; 182 test mobile pass. Chi tiết và giới hạn ở `MOBILE_ACTIVITY_VALIDATION.md`: chưa có đăng ký token/nhận push Android; giờ yên lặng vẫn theo đồng hồ server; đích thử thách chưa có route mobile; đích bài viết/hồ sơ/kết nối đã bổ sung trong đợt Community.
- Đã đồng bộ lại khung UI chính theo web: logo/mascot, font/màu, native tabs, Home, Nutrition và Profile; kiểm tra local và giới hạn ở `MOBILE_UI_ALIGNMENT.md`. Chưa nghiệm thu toàn bộ màn hình/tính năng tương đương web.
- Chưa có số tải từ Play Store, số đo inference/pin/RAM, độ chính xác hoặc ba buổi đo thiết bị thật. Các ngưỡng trên vẫn chưa được tuyên bố đạt.

## Việc phải hoàn tất trước nghiệm thu luồng lõi

1. Triển khai backend có migration `08-workout-set-version.sql` và RPC ghi theo version trước khi bật luồng lưu mobile. Đã có bằng chứng PostgreSQL/gRPC local cho hai lệnh cùng ghi version 0: một lệnh thành công, một lệnh `ABORTED`; còn phải kiểm tra qua HTTPS/VPS và trên thiết bị. UI sửa set thủ công đã có, vẫn cần nghiệm thu cạnh tranh giữa web/mobile thật.
2. Rollout bản sửa start backend: validator quyền sở hữu/pending qua Coaching, khóa transaction và từ chối tạo lại plan đã kết thúc đã có ở local. Nghiệm thu luồng thật sau khi cài HTTPS/H2: đăng nhập, refresh, tạo/tiếp tục, mất mạng trong lúc lưu, đọc lại, kết thúc và khôi phục app.
3. Hoàn thiện nháp cho thao tác nhập chưa gửi, quy trình giải quyết xung đột và bài tập tính thời gian. Hiện nút giữ nháp là thao tác tường minh; không có hàng đợi offline hoặc tự gửi lại.
4. Hoàn thiện camera/model/AI, streaming lease và snapshot phục hồi theo kế hoạch; chỉ bật từng bài sau khi có bằng chứng chất lượng.
5. Đăng ký package Android và chứng chỉ ký với provider, cấu hình EAS project/signing/env; tạo bản AAB có provenance và đo kích thước phân phối thực tế.

Hợp đồng mobile đang pin backend commit `027c2e5ea412cb8e74fef362e413e8203ba35164` (sửa quyền Social/mã lỗi RPC, không đổi schema), đã publish trên nhánh `feat/mobile-native-grpc-review` của backend để CI checkout đúng SHA. Nhánh này chưa merge hoặc rollout Core/gateway trên VPS. Giữ pin theo commit, không đổi sang branch hoặc `latest`.
