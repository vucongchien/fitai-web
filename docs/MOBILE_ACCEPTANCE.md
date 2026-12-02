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

Cập nhật ưu tiên 01/12/2026: người dùng cho phép vượt 30 MB; ưu tiên triển khai nhanh, giữ kiến trúc gọn, tránh thêm cơ chế phức tạp chỉ để giảm dung lượng. Mobile bám bố cục, màu sắc và cách tổ chức luồng của web, điều chỉnh điều khiển cho màn hình cảm ứng.

## Mốc kiểm chứng

- 02/12: hoàn thiện các luồng còn thiếu theo ưu tiên tính giờ, camera/AI, Arena, ảnh/push/OAuth và phục hồi dữ liệu.
- 03/12 trước 23:59: tích hợp backend tương thích, đóng gói bản cuối, bàn giao mã/artifact và danh sách xác nhận đạt/chưa đạt. Không tuyên bố đo đạt trên điện thoại khi chưa có thiết bị.

## Trạng thái bằng chứng

- Đã có Expo SDK 57, transport Connect TypeScript dùng gRPC-Java/OkHttp native, SecureStore refresh token, hủy request theo phiên và refresh khi quay lại foreground.
- Đã có màn hình đăng nhập bằng mật khẩu, tìm/xem bài tập, tạo/tiếp tục buổi tập thủ công, ghi set, hoàn thành/dừng và đọc kết quả thật. Luồng này chưa được nghiệm thu end-to-end với VPS.
- Nháp SQLite dùng khóa tài khoản/buổi tập và payload Protobuf. Ghi set luôn lưu ý định trước RPC, đọc lại kết quả kể cả khi mất phản hồi và không tự phát lại thao tác chưa rõ kết quả. Đăng xuất xóa nháp của tài khoản; lỗi xóa được giữ để retry.
- Ghi set dùng RPC riêng `LogWorkoutSetVersioned` và điều kiện version được kiểm tra trong transaction. Server cũ từ chối RPC này; mobile không hạ về cách ghi cũ. Nháp chưa xác nhận chỉ được thử lại khi người dùng chọn, sau khi đọc lại server; nháp xung đột được giữ để người dùng xem và chọn bản server. SQLite chặn ghi đè nháp đang chờ và chỉ xóa đúng nội dung đã đối chiếu.
- Đã bổ sung onboarding 7 bước qua `ProfileService`, đọc hồ sơ đã lưu, kiểm tra ngày sinh/lịch/số đo, lưu từng bước và đối chiếu server khi phản hồi không rõ. Kết thúc hồ sơ đủ dữ liệu yêu cầu tạo kế hoạch; Home đọc trạng thái job, cho yêu cầu/hủy và mở danh sách buổi tập của kế hoạch hiện tại. Các luồng này còn cần nghiệm thu với backend/VPS thật; nháp chưa bấm lưu mới nằm trong bộ nhớ màn hình.
- Đã có chi tiết kế hoạch và bắt đầu/tiếp tục buổi tập từ `plan_id`, đọc lại phiên sau mất phản hồi bắt đầu và giữ riêng phiên đang chạy của kế hoạch khác. Đã nối check-in coach, đổi/bỏ khung giờ theo lựa chọn server và yêu cầu cập nhật lịch. Chưa nghiệm thu nghiệp vụ này qua VPS; cập nhật lịch có thể được backend xử lý trễ.
- Đã có sửa set thủ công bằng version đã đọc, giữ version trong nháp SQLite, chặn ghi đè set AI và giải quyết nháp chưa xác nhận. Đồng hồ nghỉ dùng deadline, cập nhật khi app quay lại foreground; chưa lưu qua lần đóng app, chưa có âm thanh. Đã bổ sung ghi set theo giây bằng `LogTimedWorkoutSetVersioned`, timer pause/reset và nháp Protobuf; không ghi giây vào trường reps. Migration `09-workout-set-duration.sql` là bắt buộc trước rollout; chưa nghiệm thu bài tính giờ trên điện thoại thật.
- Các màn hình chưa cung cấp đầy đủ tính năng của web. Đã bổ sung đăng ký/OTP/reset và đổi mật khẩu, builder nhiều bài và quản lý chấn thương; xem `MOBILE_ESSENTIALS_VALIDATION.md` để biết giới hạn kiểm chứng và proof OTP phía server. Đã nối Community, ghi thời lượng, camera/AI và Arena (queue, mời bạn, phòng đấu, lịch sử); cần kiểm tra các luồng mới trên Android với backend tương thích. Social login, push, khôi phục AI đang đếm qua lần tắt app và một số cài đặt/biểu đồ vẫn chưa hoàn tất. Các chức năng dinh dưỡng và kế hoạch đã nối RPC vẫn cần nghiệm thu với backend thật.
- Camera/ONNX đã nối vào màn hình set và Arena: model pin version/hash/kích thước, chuẩn hóa tọa độ sau letterbox/rotation, calibration theo khớp, khóa vùng người bằng IoU và tối đa khoảng 15 FPS. Bộ luật/bộ đếm thuần dùng chung với web tại `src/shared/motion`. Arena dùng gRPC bidi, hàng đợi chỉ giữ frame mới nhất và ưu tiên submit/abort; đóng stream khi đổi tài khoản/rời màn hình/background, nối lại theo thao tác người dùng sau khi đọc match. Chưa kiểm chứng chất lượng inference/khóa người trên điện thoại, chưa có Re-ID hoặc checkpoint AI đang đếm qua lần tắt app. Kết quả AI đã giữ nháp mới được lưu bền vững.
- Gateway đã có test gRPC native TLS/H2 → proxy → service cho bidi và lỗi đóng stream sớm. Các test này chạy local, không thay thế kiểm tra từ Android qua VPS.
- Emulator Android API 35 đã chạy APK arm64 release/R8: đăng nhập qua TLS/gRPC native, bearer/UTF-8, 80 stream bidi tương tác rồi hủy, lỗi server đóng sớm, khôi phục SecureStore/SQLite và dọn dữ liệu khi logout đều pass. Fixture dùng dữ liệu tổng hợp qua proxy thật; đây chưa phải nghiệm thu nghiệp vụ backend/VPS. Đã sửa lỗi `onReady` của RPC gửi một request và lỗi async iterator trên Hermes được phát hiện ở bước này.
- Đã build APK arm64 release với R8 và kiểm tra ELF/ZIP 16 KB. APK local dùng chứng chỉ debug của template; chưa phải bản phát hành có signing/provenance.
- CI đã có kiểm tra hợp đồng pin theo commit, mobile lint/type/test/Metro và native release khi có thay đổi tương ứng. Chưa hoàn thành pipeline EAS release, ký production, rollout/rollback theo digest và kiểm chứng workflow trên GitHub.
- Đã nối thêm dinh dưỡng (menu, pantry, ghi bữa ăn, lịch sử theo ngày UTC, insight, dị ứng và đặt giờ ăn), tiến độ (lịch sử tập có phân trang, ghi/xem số đo) và hồ sơ (đổi tên, mở lại thiết lập sức khỏe). Đây là các luồng RPC đã triển khai, chưa nghiệm thu với VPS thật. Đã thêm chọn/tải ảnh đại diện và ảnh tiến độ qua `CreateProfileImageUpload` rồi binary PUT, giới hạn ảnh 5 MB, chỉ HTTPS, hủy theo phiên và chỉ gắn URL sau upload thành công. Cần nghiệm thu với S3/provider thật; biểu đồ vẫn còn thiếu.
- Bữa ăn/số đo/bài viết có nháp SQLite theo tài khoản; giữ cả nội dung nhập chưa hợp lệ, đánh dấu intent trước RPC và giữ khóa chưa rõ kết quả qua lần mở app. Không tự gửi lại. Người dùng cần xem lịch sử rồi xác nhận bỏ nháp để nhập lại; logout xóa nháp của tài khoản. RPC hiện không có idempotency key nên chưa tự đối soát/gộp bản ghi ngoài set. API đọc giờ ăn hiện chưa có, nên màn hình chỉ nhập giờ muốn thay đổi và hiển thị xác nhận từ lần lưu.
- Đã SSH vào VPS theo ủy quyền và triển khai riêng Nginx/Certbot tại `/opt/fitai-tls`. `https://180.93.42.156` có chứng chỉ Let’s Encrypt/IP SAN hợp lệ; kiểm tra từ máy ngoài xác nhận TLS, ALPN `h2`, native GetJWKS (`grpc-status: 0`) và Connect GetJWKS. Cấp staging và gia hạn dry-run pass; timer 6 giờ đã bật, lần chạy service đầu tiên thành công. Không thay đổi DB, firewall, tài khoản hoặc container ứng dụng cũ. Chưa có cảnh báo gia hạn gửi ra ngoài hay điện thoại thật kết nối ADB. Chi tiết vận hành/rollback ở `gym-companion/infra/gateway/tls/OPERATIONS.md`; bằng chứng local ở `scratch/fitai-mobile-start/https-probe.txt`.
- Gateway đang chạy vẫn là bản cũ: nhánh thiếu bearer/giả token nội bộ từ chối đúng quyền nhưng trả JSON/HTTP thay vì framing lỗi gRPC native. HTTPS không đồng nghĩa đã rollout gateway/Core mới; RPC ghi version và bản sửa start vẫn cần triển khai có kiểm soát. Chưa xác nhận login/refresh, ghi buổi tập, bidi hoặc web gRPC-Web/CORS trên VPS.
- Đã bổ sung hộp thông báo/phân trang/đánh dấu đọc, tùy chọn nhận thông báo, XP/streak/FitCoins/huy hiệu và xếp hạng cá nhân. Các luồng dùng generated gRPC client thật; 182 test mobile pass. Chi tiết và giới hạn ở `MOBILE_ACTIVITY_VALIDATION.md`: chưa có đăng ký token/nhận push Android; giờ yên lặng vẫn theo đồng hồ server; đích thử thách/lời mời đã có route mobile; đích bài viết/hồ sơ/kết nối đã bổ sung trong đợt Community.
- Đã đồng bộ lại khung UI chính theo web: logo/mascot, font/màu, native tabs, Home, Nutrition và Profile; kiểm tra local và giới hạn ở `MOBILE_UI_ALIGNMENT.md`. Chưa nghiệm thu toàn bộ màn hình/tính năng tương đương web.
- Chưa có số tải từ Play Store, số đo inference/pin/RAM, độ chính xác hoặc ba buổi đo thiết bị thật. Các ngưỡng trên vẫn chưa được tuyên bố đạt.

## Việc phải hoàn tất trước nghiệm thu luồng lõi

1. Triển khai backend có migration `08-workout-set-version.sql` và `09-workout-set-duration.sql` và RPC ghi theo version trước khi bật luồng lưu mobile. Đã có bằng chứng PostgreSQL/gRPC local cho hai lệnh cùng ghi version 0: một lệnh thành công, một lệnh `ABORTED`; còn phải kiểm tra qua HTTPS/VPS và trên thiết bị. UI sửa set thủ công đã có, vẫn cần nghiệm thu cạnh tranh giữa web/mobile thật.
2. Rollout bản sửa start backend: validator quyền sở hữu/pending qua Coaching, khóa transaction và từ chối tạo lại plan đã kết thúc đã có ở local. Nghiệm thu luồng thật sau khi cài HTTPS/H2: đăng nhập, refresh, tạo/tiếp tục, mất mạng trong lúc lưu, đọc lại, kết thúc và khôi phục app.
3. Hoàn thiện nháp cho thao tác nhập chưa gửi, quy trình giải quyết xung đột cho các form ngoài set. Bài tính thời gian đã có luồng ghi riêng; hiện nút giữ nháp là thao tác tường minh; không có hàng đợi offline hoặc tự gửi lại.
4. Hoàn thiện camera/model/AI, streaming lease và snapshot phục hồi theo kế hoạch; chỉ bật từng bài sau khi có bằng chứng chất lượng.
5. Đăng ký package Android và chứng chỉ ký với provider, cấu hình EAS project/signing/env; tạo bản AAB có provenance và đo kích thước phân phối thực tế.

Hợp đồng mobile đang pin backend commit `536747b7d371267f2d2ba230a18b0c4850b0f3f2` (thêm thời lượng và RPC timed/versioned, giữ bản sửa quyền Social/mã lỗi RPC), đã publish trên nhánh `feat/mobile-native-grpc-review` của backend để CI checkout đúng SHA. Nhánh này chưa merge hoặc rollout Core/gateway trên VPS. Giữ pin theo commit, không đổi sang branch hoặc `latest`.

## Cập nhật chức năng ngày 02/12

- Bản backend timed: Buf lint/breaking, `make lint`, `make test-module MODULE=workout_execution` (507 pass) và `make test-all` (3103 pass) đã qua trong snapshot Docker tách biệt, không ghi đè env repo. Commit đã publish; chưa rollout VPS.
- Native pose Kotlin compile release và APK x86_64 release/R8 đã build thành công. APK local `scratch/fitai-mobile-duration/fitai-camera-arena-local.apk` có 34.888.696 byte; 29 thư viện ELF/ZIP đạt alignment 16 KB. Đây là variant e2e/debug-signing, trỏ tới HTTPS emulator; chưa phải bản cài production và chưa chứng minh inference/đấu Arena hoặc upload S3 thực tế.
- OAuth hiện trao đổi authorization code/state qua server; chưa có luồng native/PKCE được nghiệm thu. Không thể thay bằng Google ID token mà không đổi hợp đồng/backend.
- Push hiện chỉ có đăng ký token; thiếu RPC hủy token gắn với chủ tài khoản. Cần xử lý vòng đời logout/đổi tài khoản trước khi bật, cùng cấu hình Firebase Android/signing. Không đăng ký token để rồi để thông báo tài khoản cũ gửi tới máy sau logout.
- Preflight mở camera/model và yêu cầu calibration cơ thể thành công trước khi ghép trận hoặc nhận lời mời. Vào background/rời màn hình hủy chờ ghép, quay lại đọc lại match/lịch sử.
- CI mobile theo dõi thêm `src/shared/motion/**`, để thay đổi bộ luật dùng chung vẫn chạy kiểm tra mobile.
- Preflight mobile chặn Arena khi có buổi tập thường đang chạy; vẫn cần xử lý atomic phía server để tránh race vì referee hiện có nhánh abort phiên thuộc plan khác.

- Đã kiểm tra cấu hình có sẵn: Firebase web tại `.env.local`/`.env.production` cùng project với FCM trong backend `.env.ai`; credential server xác thực Google thành công. Đã đăng ký `com.fitai.mobile` và `com.fitai.mobile.e2e` trong project hiện có, giữ nguyên app Android cũ. File client `google-services.production.json`/`google-services.e2e.json` tải về thư mục scratch ngoài Git. Chưa nối push hoặc chứng minh giao nhận token; không đưa private key/service account vào app.
