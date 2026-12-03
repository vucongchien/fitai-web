# Checkpoint onboarding Android — 01/12/2026

Ưu tiên mới của người dùng: 30 MB là mục tiêu tham khảo, có thể vượt; ưu tiên triển khai nhanh, ít cơ chế phụ và UI bám web. Không có gate kích thước 30 MB trong pipeline.

## Đã triển khai

- Onboarding 7 bước dùng `ProfileService` qua native gRPC: mục tiêu, số đo/kinh nghiệm, thông tin cơ thể, lịch tuần, thiết bị/nhóm cơ, vùng đau và coach style.
- Đọc câu trả lời đã lưu từ server; chỉ gửi các trường của bước hiện tại. Lưu trùng bị chặn. Sau lỗi không rõ kết quả, phải đối chiếu server hoặc chủ động tải lại trước khi ghi tiếp.
- Lưu hồ sơ và yêu cầu tạo kế hoạch có kết quả riêng; lỗi tạo kế hoạch không biến lần lưu hồ sơ đã xác nhận thành thất bại.
- Home đọc hồ sơ/trạng thái tạo kế hoạch, hỗ trợ yêu cầu/hủy và mở kế hoạch hiện tại. Roadmap đọc các tuần/buổi tập và mở rộng prescription để xem bài, set, rep/thời gian, tải và ghi chú. Chưa có đầy đủ chỉnh lịch hoặc thực thi buổi tập theo kế hoạch.
- Dùng lại Anybody/Atkinson từ web dưới dạng TTF static, cùng màu lựa chọn, kiểu nút và tiến trình 7 bước. License OFL được giữ trong source và metadata font đóng gói.

## Bằng chứng runtime

Emulator API 35 x86_64, APK arm64 release/R8 chạy qua native translation. Fixture local dùng TLS/H2 và production gateway proxy với generated RPCs; dữ liệu hồ sơ tổng hợp, không thay thế nghiệm thu backend production.

Đã đăng nhập, sửa mục tiêu, thử cân nặng 301 kg bị chặn rồi sửa thành 73,5 kg, lưu qua đủ 7 bước, thêm vùng đau/side/ghi chú và chọn coach style. Đã mở lại app và đọc được phiên/hồ sơ đã lưu. Lỗi giữ vị trí cuộn từ bước dài đã được sửa; bước tiếp theo mở từ đầu trang.

Fixture chưa cung cấp coaching generation; khi nó trả `UNIMPLEMENTED`, màn hình vẫn giữ xác nhận hồ sơ đã lưu và hướng dẫn kiểm tra trạng thái kế hoạch. Các trạng thái job và yêu cầu bị mất phản hồi có unit test; chưa có nghiệm thu job từ Android qua VPS.

Ảnh local tại `E:/LEARN/a/scratch/fitai-mobile-onboarding/`: `goals.png`, `week-fixed.png`, `safety.png`, `review.png`, `finished.png`, `home-large.png`, `preview-login.png`. Home đã được xem với font scale 1,3; đã trả cấu hình emulator về 1,0. Kiểm tra này không chứng minh hiệu năng thiết bị thật.

## Kiểm tra

- `pnpm exec vitest run tests/mobile --maxWorkers=2`: **83 test pass**. Một lần chạy song song với native build bị timeout khởi tạo worker; chạy lại đủ test với 2 worker đã pass, không bỏ test.
- `pnpm typecheck:mobile`, `pnpm audit:mobile`, `pnpm exec oxlint --quiet apps/mobile/src tests/mobile tests/mocks/react-native.tsx`: pass.
- Backend `go test ./internal/gateway/testsupport/mobilefixture`: pass; fixture mở rộng hỗ trợ lưu/đọc profile có bearer.
- Backend `make test-all`: **3.042 test pass, 0 fail**, có race detector, chạy trên checkout snapshot riêng để giữ nguyên `.env` của repo làm việc.
- Backend `docker run --rm --env GOMEMLIMIT=4GiB --mount type=volume,source=fitai-mobile-go-build,target=/root/.cache/go-build fitai-app:test make lint`: pass.
- Backend `buf lint proto`, `buf breaking proto --against <baseline-descriptor>`: pass; đợt này không đổi schema.
- Gradle `:app:assembleRelease -PreactNativeArchitectures=arm64-v8a --console=plain`: pass cho UI fixture và preview thường.
- APK preview: kiểm tra ELF/ZIP 16 KB cho 26 thư viện, `zipalign -c -P 16 -v 4` và kiểm tra package/không chứa CA hoặc mã fixture đều pass. Đã cài/mở màn hình đăng nhập trên emulator.

## Artifact

- File: `E:/LEARN/a/scratch/fitai-mobile-onboarding/fitai-preview-arm64.apk`.
- Kích thước: **29.237.088 byte** (29,24 MB); không phải số tải từ Play.
- SHA-256: `096c9544366902c5870825f77dbddd810420fd6aa12d109dfcf738ea047f70be`.
- Package: `com.fitai.mobile.preview`, ký debug. RPC origin `https://180.93.42.156` chưa được triển khai/xác nhận TLS/H2.
- Backend local commit/pin: `57c1e998512945a9a8a6cfc9a7a79a1da132e37e`. Chưa push, chạy workflow GitHub, deploy VPS, ký production hoặc xuất bản store.

Kết quả pipeline chốt frontend và commit được ghi trong `validation.txt` cạnh APK. Toàn bộ goal vẫn đang triển khai theo `MOBILE_ACCEPTANCE.md`. Đăng ký/OTP còn cần xử lý bằng chứng xác minh phía server trước khi bật trên mobile; nháp onboarding chưa bấm lưu hiện chỉ nằm trong bộ nhớ màn hình.
