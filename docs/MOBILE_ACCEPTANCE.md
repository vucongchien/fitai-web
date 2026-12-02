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
- Đã bổ sung hộp thông báo/phân trang/đánh dấu đọc, tùy chọn nhận thông báo, XP/streak/FitCoins/huy hiệu và xếp hạng cá nhân. Các luồng dùng generated gRPC client thật; 182 test mobile pass. Chi tiết và giới hạn ở `MOBILE_ACTIVITY_VALIDATION.md`: push Android đã được nối và kiểm tra local trong cập nhật bên dưới; giờ yên lặng vẫn theo đồng hồ server; đích thử thách/lời mời đã có route mobile; đích bài viết/hồ sơ/kết nối đã bổ sung trong đợt Community.
- Đã đồng bộ lại khung UI chính theo web: logo/mascot, font/màu, native tabs, Home, Nutrition và Profile; kiểm tra local và giới hạn ở `MOBILE_UI_ALIGNMENT.md`. Chưa nghiệm thu toàn bộ màn hình/tính năng tương đương web.
- Chưa có số tải từ Play Store, số đo inference/pin/RAM, độ chính xác hoặc ba buổi đo thiết bị thật. Các ngưỡng trên vẫn chưa được tuyên bố đạt.

## Việc phải hoàn tất trước nghiệm thu luồng lõi

1. Triển khai backend có migration `08-workout-set-version.sql` và `09-workout-set-duration.sql` và RPC ghi theo version trước khi bật luồng lưu mobile. Đã có bằng chứng PostgreSQL/gRPC local cho hai lệnh cùng ghi version 0: một lệnh thành công, một lệnh `ABORTED`; còn phải kiểm tra qua HTTPS/VPS và trên thiết bị. UI sửa set thủ công đã có, vẫn cần nghiệm thu cạnh tranh giữa web/mobile thật.
2. Rollout bản sửa start backend: validator quyền sở hữu/pending qua Coaching, khóa transaction và từ chối tạo lại plan đã kết thúc đã có ở local. Nghiệm thu luồng thật sau khi cài HTTPS/H2: đăng nhập, refresh, tạo/tiếp tục, mất mạng trong lúc lưu, đọc lại, kết thúc và khôi phục app.
3. Hoàn thiện nháp cho thao tác nhập chưa gửi, quy trình giải quyết xung đột cho các form ngoài set. Bài tính thời gian đã có luồng ghi riêng; hiện nút giữ nháp là thao tác tường minh; không có hàng đợi offline hoặc tự gửi lại.
4. Hoàn thiện camera/model/AI, streaming lease và snapshot phục hồi theo kế hoạch; chỉ bật từng bài sau khi có bằng chứng chất lượng.
5. Đăng ký package Android và chứng chỉ ký với provider, cấu hình EAS project/signing/env; tạo bản AAB có provenance và đo kích thước phân phối thực tế.

Hợp đồng mobile đang pin backend commit `991195ad29a7eccb898f5f0bb6ba3edf1be0586c` (bảo vệ workout khi mở Arena, giữ hủy token theo chủ tài khoản, thời lượng/RPC timed/versioned và bản sửa quyền Social/mã lỗi RPC), đã publish trên nhánh `feat/mobile-native-grpc-review` của backend để CI checkout đúng SHA. Nhánh này chưa merge hoặc rollout Core/gateway trên VPS. Giữ pin theo commit, không đổi sang branch hoặc `latest`.

## Cập nhật chức năng ngày 02/12

- Bản backend timed: Buf lint/breaking, `make lint`, `make test-module MODULE=workout_execution` (507 pass) và `make test-all` (3103 pass) đã qua trong snapshot Docker tách biệt, không ghi đè env repo. Commit đã publish; chưa rollout VPS.
- Native pose Kotlin compile release và APK x86_64 release/R8 đã build thành công. APK local `scratch/fitai-mobile-duration/fitai-camera-arena-local.apk` có 34.888.696 byte; 29 thư viện ELF/ZIP đạt alignment 16 KB. Đây là variant e2e/debug-signing, trỏ tới HTTPS emulator; chưa phải bản cài production và chưa chứng minh inference/đấu Arena hoặc upload S3 thực tế.
- OAuth hiện trao đổi authorization code/state qua server; chưa có luồng native/PKCE được nghiệm thu. Không thể thay bằng Google ID token mà không đổi hợp đồng/backend.
- Push dùng trực tiếp token FCM Android; thêm RPC hủy theo chủ tài khoản, transaction/advisory lock để một token chỉ có một tài khoản hoạt động, lưu marker trước đăng ký và hủy token native khi logout/phiên hết hạn. Không đăng ký trên backend cũ thiếu RPC hủy. Đã kiểm tra trên emulator API 35 với backend thật local: xin quyền, đăng ký, nhận thông báo background, chạm mở Profile và logout đưa số thiết bị hoạt động về 0. Bản có Firebase đã build release/R8; chưa nghiệm thu trên điện thoại/VPS hoặc ký production.
- Preflight mở camera/model và yêu cầu calibration cơ thể thành công trước khi ghép trận hoặc nhận lời mời. Vào background/rời màn hình hủy chờ ghép, quay lại đọc lại match/lịch sử.
- CI mobile theo dõi thêm `src/shared/motion/**`, để thay đổi bộ luật dùng chung vẫn chạy kiểm tra mobile.
- Preflight mobile chặn Arena khi có buổi tập thường đang chạy. Backend đã bỏ nhánh tự abort plan khác, từ chối bằng FailedPrecondition và chỉ phát ready sau khi lưu workout thành công. Test PostgreSQL dùng barrier xác nhận hai lần tạo cạnh tranh chỉ có một workout tồn tại; index unique hiện có bảo vệ một IN_PROGRESS/user. Không có distributed transaction giữa Redis/phòng đấu và PostgreSQL; nghiệm thu Arena trên thiết bị vẫn còn.

- Đã kiểm tra cấu hình có sẵn: Firebase web tại `.env.local`/`.env.production` cùng project với FCM trong backend `.env.ai`; credential server xác thực Google thành công. Đã đăng ký `com.fitai.mobile` và `com.fitai.mobile.e2e` trong project hiện có, giữ nguyên app Android cũ. File client `google-services.production.json`/`google-services.e2e.json` tải về thư mục scratch ngoài Git. Đã dùng client config để nối FCM và xác nhận giao nhận local; private key/service account chỉ nằm ở server. Keystore production vẫn chưa có.

## Trạng thái bàn giao bổ sung ngày 02/12

- `fitai-web`: checkpoint push `9e6ad96`, pipeline `pnpm precommit` pass toàn bộ, bao gồm test, type-check, mobile audit/Metro và production web build. APK x86_64 local mới `scratch/fitai-mobile-duration/fitai-push-local.apk`: **35.595.001 byte**, SHA-256 `abf5cd76c0dd97c84d756bf3aebbfb6ff66ad6120c0317fd092ef2b07b0716c2`, 30 native libraries đạt ELF/ZIP alignment 16 KB. Bản trước cập nhật handler foreground đã chạy FCM background/tap/logout; handler foreground mới đã compile, chưa có kiểm thử giao nhận riêng. APK dùng e2e trust/debug signing, không phải bản production cho điện thoại.
- `gym-companion`: checkpoint `991195a` đã publish; `make SHELL=/bin/bash test-module MODULE=workout_execution` 508 pass, `make SHELL=/bin/bash test-all` 3108 pass (lượt cuối đã xóa cache kết quả test), `make lint` pass đủ 19 linters; Buf lint/breaking pass. Đã so khớp toàn bộ Go source thay đổi với snapshot được kiểm tra. Không rollout VPS trong đợt local này.

Toàn bộ mục tiêu chưa hoàn tất. Các phần còn lại gồm: Google/Facebook login mobile (đã tìm thấy credential server, nhưng chưa có flow native được nghiệm thu), ràng buộc bằng chứng OTP/atomic verify phía backend, biểu đồ tiến độ tương đương web, snapshot AI giữa set khi app bị kill, nghiệm thu camera/Arena/upload S3 thật, cấu hình signing/EAS và CI release có provenance, rollout backend/gateway và nghiệm thu qua VPS. Không đánh dấu các phần này là hoàn thành chỉ vì đã có route hoặc API.

## Đợt core tiếp theo — 02/12/2026

Theo yêu cầu mới, tạm bỏ qua Google/Facebook login và OTP. Các thay đổi auth đang dở đã được cất riêng trong local stash của từng repo, kèm patch ngoài Git tại `scratch/fitai-mobile-core/deferred-auth`; chúng chưa được kiểm tra và không nằm trong đợt core này. Đăng nhập hiện có vẫn giữ hành vi cũ; việc dọn camera checkpoint khi logout là phần cách ly dữ liệu buổi tập.

- Camera có checkpoint SQLite theo tài khoản, buổi tập, bài và set. App lưu sau mỗi rep hoặc giây giữ và ưu tiên bài có checkpoint gần nhất khi mở lại buổi tập. Người tập có thể xem kết quả đã lưu hoặc hiệu chuẩn để tiếp tục. Rep dở và thời gian app đóng không được tính. App kiểm tra luật, số đo và điểm form trước khi phục hồi. Checkpoint hết hạn sau 24 giờ. Mục “Kept on this device” chỉ cập nhật sau khi SQLite xác nhận ghi.
- Chuyển kết quả camera thành set/nháp vẫn dùng pipeline ghi theo version hiện có. Chỉ dọn checkpoint sau khi có kết quả lưu/nháp bền vững, hoặc người dùng xác nhận bỏ; dọn dữ liệu khi kết thúc buổi tập và logout. Các trường nhập tay bị khóa khi đang giữ kết quả camera để tránh thay đổi số rep mà giữ nhầm telemetry.
- Tiến độ thêm đồ thị cân nặng/body fat theo 30/90 ngày hoặc toàn bộ lịch sử, biến thiên đúng đơn vị và xử lý thiếu số đo. Không thêm thư viện chart. Thống kê workout ghi rõ chỉ gồm các bản đã tải; chart giới hạn 120 điểm gần nhất trong phạm vi chọn.
- Khi server yêu cầu xác nhận khối lượng tập vượt ngưỡng, app hiện cảnh báo và đợi thao tác “Confirm and finish workout”. Điều hướng sang tổng kết vẫn dựa vào trạng thái buổi tập đọc lại từ server.
- Backend Arena ghi giây vào duration cho bài DURATION và rep cho bài REPS, cả khi hoàn thành và hủy. Trận không có vận động không tạo một set giả. Không đổi schema hay thêm migration cho thay đổi này.

- `fitai-web` đã qua `pnpm precommit` và `pnpm proto:check`. APK local `scratch/fitai-mobile-core/fitai-core-local.apk` được tạo bằng `gradlew.bat :app:assembleRelease -PreactNativeArchitectures=x86_64`. APK có 35.620.037 byte và 30 thư viện đạt kiểm tra alignment 16 KB bằng `scripts/check-android-artifact.py`. Bản này dùng cho emulator với backend local.
- `gym-companion` đã qua `make SHELL=/bin/bash test-all` trong snapshot Docker riêng với 3.114 test pass, bao gồm ghi đúng đơn vị khi hoàn thành hoặc hủy Arena. `make lint` pass.

Các thay đổi đợt này nằm trong staged diff để review. Camera và phục hồi sau khi app bị đóng cần nghiệm thu trên máy thật. Signing production và rollout VPS vẫn đang chờ.

## Tập luyện, bữa ăn và kỷ lục cá nhân

- Buổi tập gợi ý set chưa ghi đầu tiên qua khởi động, bài chính và thả lỏng. Số set dựa trên dữ liệu server, kể cả khi một bài xuất hiện ở nhiều phần. Sau khi xác nhận set cuối của một bài, app chuyển gợi ý sang bài còn thiếu và dùng thời gian nghỉ giữa bài theo kế hoạch. Người dùng vẫn có thể chọn thứ tự tập. Tổng kết đọc riêng kết quả và tên bài để lỗi tải kế hoạch không chặn kết quả.
- Dinh dưỡng có màn riêng cho sáng, trưa, tối và bữa phụ. Có lựa chọn trong thực đơn, hướng dẫn nấu, ghi món theo gợi ý hoặc nhập tay, và tối đa 12 bản ghi gần nhất của bữa đó trong bảy ngày UTC. Lịch sử đầy đủ vẫn mở được từ màn bữa ăn. Nháp ghi món dùng cơ chế lưu và đối chiếu đang có.
- Tiến độ và Hồ sơ mở danh sách kỷ lục từ `GetPersonalRecords`, có mức tạ, số rep, 1RM ước tính và ngày lập kỷ lục khi backend cung cấp.
- `fitai-web` qua `pnpm precommit`, gồm test nghiệp vụ, type-check web/mobile, xuất bundle Android và build web production. Đợt này chưa cài các màn mới lên thiết bị, chưa tạo APK mới. Phần đăng nhập tiếp tục được hoãn theo yêu cầu.

## Bổ sung các chức năng còn lại

- Danh mục bài tập dùng bộ lọc server và phân trang. Buổi tập tự tạo hỗ trợ đổi thứ tự và chỉnh set, reps/giây, tạ và thời gian nghỉ giữa set. Android đọc hướng dẫn và phản hồi camera bằng giọng nói, kèm rung và báo hết giờ nghỉ khi app đang mở.
- Tiến độ thêm mục tiêu tập trong bảy ngày, lịch tập 12 tuần, calories 14 ngày, bản đồ nhóm cơ ưu tiên và so sánh ảnh trước–sau. Lịch dựa trên các trang lịch sử đã tải. Calories chỉ tính ngày có ghi món. Các mốc lịch dùng UTC.
- `GetMealSchedule` đọc giờ ăn theo tài khoản, kể cả khi chưa có thực đơn ngày. Mobile hiển thị dữ liệu đã lưu, chỉ gửi các ô được chỉnh và cho đọc lại server khi chưa rõ kết quả lưu.
- Arena chia sẻ mã kèm link HTTPS khi có host web. Bản Android production có cấu hình App Links và endpoint web trả thông tin xác minh chữ ký khi được cấu hình.
- Google/Facebook dùng trình duyệt hệ thống, state ràng buộc với phiên đăng nhập và mã verifier, và bật theo cấu hình. OTP đăng ký chỉ cấp proof sau khi xác thực mã, lưu hash và tiêu thụ một lần trong transaction tạo tài khoản. Cần migration auth `10-auth-otp-verification.sql` trước khi bật luồng mới. Giữ luồng đăng nhập mật khẩu.
- Workflow Android production dùng EAS, kiểm tra chữ ký upload và tạo provenance cho AAB. Cần cấu hình EAS, chứng chỉ upload, chứng chỉ ứng dụng cho App Links và xác nhận trên Android thật. Cách cấu hình ở `apps/mobile/README.md`.

### Kiểm chứng local

- `fitai-web` đã qua `pnpm precommit` và `pnpm --filter @fitai/mobile exec expo install --check`. Sau khi buộc route App Links đọc biến môi trường lúc chạy, `pnpm exec oxlint --quiet src/app/.well-known/assetlinks.json/route.ts` và `pnpm exec next build` đều qua. Request HTTP vào bản build local nhận đúng package và fingerprint thử. YAML và cú pháp Bash của workflow Android production đã được kiểm tra local.
- `gym-companion` đã qua `go test -tags unit ./internal/auth/... ./internal/nutrition/... ./internal/gateway/middleware ./internal/shared/seeder` và `go test -tags e2e -p 1 ./internal/auth/tests/e2e` trên PostgreSQL local riêng. `buf lint proto` và `buf breaking proto --against E:/LEARN/a/scratch/fitai-mobile-contract-baseline.bin` qua. Lint toàn repo hết thời gian trên Windows. Lint phạm vi thay đổi đã qua bằng `golangci-lint run --build-tags 'unit,integration,e2e' --timeout=4m ./internal/auth/... ./internal/nutrition/... ./internal/shared/seeder ./internal/workout_execution/application/command`.
- Các tệp TypeScript sinh lại khớp với schema backend local. `pnpm proto:check` yêu cầu commit và pin revision backend mới vì proto đang ở staged diff. Chưa cập nhật `contracts.lock.json` sang revision chưa được publish.
- APK preview được build bằng JDK 21 và `gradlew.bat :app:assembleRelease -PreactNativeArchitectures=arm64-v8a --max-workers=4 --console=plain`. File `scratch/fitai-mobile-core/fitai-mobile-preview-arm64.apk` có 33.414.018 byte. `check-android-artifact.py` xác nhận 30 thư viện đạt alignment 16 KB, `check-mobile-release.py --variant preview` xác nhận package và artifact isolation, `apksigner verify` xác nhận chữ ký preview.
- APK preview trỏ tới gateway đã cấu hình và dùng đăng nhập mật khẩu. Google/Facebook và FCM cần cấu hình phù hợp để bật. VPS còn chờ rollout và migration. Chưa có thiết bị Android kết nối ADB, EAS project hay khóa ký production trên máy để xác nhận App Links, camera, Arena, S3 và ký AAB.

### Nghiệm thu gateway và Android local

- `gym-companion` hủy context trước khi chờ Coaching dừng trên đường thoát của tiến trình AI. Container local thiếu `EMAIL_PROVIDER` thoát với mã 1 và báo đúng cấu hình thiếu. Với `EMAIL_PROVIDER=mock` và `SMS_PROVIDER=mock`, AI hoạt động và đăng ký route qua gateway. `go test ./cmd/ai` biên dịch thành công và `golangci-lint run --build-tags 'unit,integration,e2e' --timeout=3m ./cmd/ai` qua.
- `fitai-web` qua `pnpm exec vitest run --config vitest.local.config.mts --maxWorkers=1` với 4/4 bài trên gateway và PostgreSQL local. Xác nhận cùng lúc hai lần verify OTP chỉ một lần thành công, cùng proof đăng ký chỉ tạo được một tài khoản, và chỉnh một giờ ăn giữ nguyên lịch của tài khoản thứ hai. Hồ sơ chấn thương và Community cũng qua. `pnpm exec tsc --noEmit --pretty false` và lint ba tệp test thay đổi đều qua.
- Android API 35 chạy APK `scratch/fitai-mobile-final-local/fitai-mobile-e2e-local-x86_64.apk` được tạo bằng `gradlew.bat :app:assembleRelease -PreactNativeArchitectures=x86_64 --max-workers=3 --console=plain`. Package `com.fitai.mobile.e2e`, chữ ký local và alignment 16 KB của 30 thư viện đã được xác nhận. APK có 35.818.088 byte, dùng CA dành riêng cho TLS local.
- Trên emulator, app đăng nhập và lưu giờ ăn qua gRPC native, đóng mở lại rồi đọc đúng giá trị đã lưu. Màn danh mục bài tập mở được bộ lọc nhóm cơ. Chi tiết artifact và log ở `scratch/fitai-mobile-final-local`.
- Đã sinh lại TypeScript và so khớp các hợp đồng Auth/Nutrition với proto backend hiện tại. `pnpm proto:check` vẫn yêu cầu commit backend mới để CI pin đúng SHA. Hai repo đang để staged diff. Kiểm tra Android thật, cấu hình phát hành và rollout VPS vẫn còn chờ.

### Báo đau, sửa đề xuất AI và đồng hồ nghỉ

- Màn tập có nút báo đau. App gửi lý do `pain` qua API dừng buổi và chờ trạng thái từ server. API lưu loại lý do dừng. Người tập thêm vùng đau và ghi chú chấn thương trong Hồ sơ.
- Đề xuất AI cho phép đổi thứ tự trong từng pha, bỏ bài và chỉnh số set, reps hoặc giây, tạ và thời gian nghỉ trước khi lưu. App giữ các giá trị gốc ở những ô để trống và hiển thị kế hoạch được server xác nhận để kiểm tra trước khi tập.
- Đồng hồ nghỉ lưu mốc kết thúc theo tài khoản và buổi tập. Khi mở lại app, thời gian đã trôi qua được trừ khỏi giờ nghỉ. Nút cộng 10 giây hoạt động như trên web. Khi bỏ qua giờ nghỉ hoặc kết thúc buổi từ màn tập, app xóa mốc đã lưu.

### Đối chiếu Android với web client

| Nhóm                  | Luồng có trong Android                                                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tài khoản và hồ sơ    | Mật khẩu, đăng ký, OTP, khôi phục, Google/Facebook khi có cấu hình, onboarding, ảnh, mục tiêu, thiết bị tập và lịch sử chấn thương                                                          |
| Huấn luyện            | Roadmap, lịch, cập nhật lịch, check-in, tìm và xem bài tập, tự tạo buổi và chỉnh đề xuất AI. Xuất PDF chọn tuần, bố cục, nội dung và ngôn ngữ như web                                       |
| Buổi tập              | Số rep và giây, đếm ngược set và nghỉ, cộng 10 giây, sửa set theo version, khôi phục nháp, camera trước/sau, lật gương và phân tích video trên máy                                          |
| Kết thúc buổi         | Lý do dừng, chọn vùng đau và lưu chấn thương sau khi server xác nhận dừng, xác nhận quá tải, tổng kết thời lượng, so với các buổi trước, kỷ lục đã được server ghi và chia sẻ lên Community |
| Dinh dưỡng và tiến độ | Thực đơn, pantry, dị ứng, giờ ăn, ghi và xem lịch sử bữa ăn, mục tiêu cân nặng/body fat/calories, đo cơ thể, ảnh so sánh và lịch sử tập                                                     |
| Cộng đồng và Arena    | Feed, người dùng, kết nối, bài, bình luận, phản ứng, xếp hạng, huy hiệu, mời, ghép trận, kết quả đối đầu, chơi lại và thông báo                                                             |

PDF dùng chung dữ liệu và trang in với web. File được tạo trên thiết bị và mở trình chia sẻ hoặc in Android. Phân tích clip dùng cùng model và luật như camera trực tiếp trong buổi tập cá nhân. Arena giữ đầu vào camera trực tiếp.

So sánh khối lượng dùng tối đa mười buổi hoàn thành trước buổi được xem. Thẻ kỷ lục dùng bản ghi đang được server lưu khi ngày đạt và dữ liệu set khớp buổi, nên ứng dụng không dựng lại kỷ lục cũ đã bị một lần mới hơn thay thế.

Nghiệm thu production còn phụ thuộc người dùng thử trên điện thoại, gateway HTTPS sau rollout, Firebase/OAuth/S3 của môi trường đích và khóa ký Android. Các trang public, admin và partner nằm ngoài phạm vi. Mục gửi feedback trên web hiện chỉ xác nhận ở giao diện, chưa có thao tác lưu backend để đối chiếu.

### Kết quả kiểm tra bản đồng bộ

- `pnpm precommit` qua toàn bộ pipeline, gồm build web production và xuất bundle Android. Sau sửa tương thích Hermes, `pnpm typecheck:mobile`, `pnpm exec oxlint --quiet apps/mobile/src tests/mobile scripts/pre-commit.mjs` và `pnpm exec vitest run --maxWorkers=2 tests/mobile/home.test.ts tests/mobile/nutrition.test.ts tests/mobile/progress-model.test.ts` đều qua. Lượt Vitest sau sửa có 22 bài pass.
- `gradlew.bat :app:assembleRelease -PreactNativeArchitectures=x86_64 --max-workers=2 --console=plain` tạo APK local 35.938.844 byte. `scripts/check-android-artifact.py` xác nhận alignment 16 KB của 30 thư viện. `apksigner verify --verbose` xác nhận chữ ký local. Giữ cấu hình thu gọn R8 và các lớp ONNX Runtime được gọi từ JNI.
- APK release trên Android API 35 mở Today với kế hoạch thật trong PostgreSQL local, tạo PDF và mở trình chia sẻ Android. Set Plank tăng mục tiêu từ 30 lên 40 giây, ghi thực tế 8 giây và chuyển sang set thứ hai. Clip thử phát đến hết và app quay lại màn tập. Chưa đo độ chính xác đếm động tác với người thật.
- Báo đau trong cùng buổi được xác nhận trên app và PostgreSQL. Buổi và kế hoạch thành `ABORTED`, lý do `pain`, set 8 giây vẫn còn và hồ sơ có đúng một bản ghi đầu gối trái với ghi chú thử.
