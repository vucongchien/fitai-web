# Kiểm chứng Android native — 01/12/2026

## Phạm vi bằng chứng

Hai repo local: `fitai-web` và `gym-companion`, branch `feat/mobile-native-grpc`. Chưa push, deploy VPS, chạy workflow GitHub, ký production hoặc phát hành store.

Emulator riêng `emulator-5562`: API 35 Google Play x86_64, chạy APK arm64 qua native translation. APK dùng Hermes và release/R8, ký debug. Kết quả này xác nhận khả năng hoạt động; không dùng làm số đo hiệu năng hoặc thay thế điện thoại thật.

## Kết quả runtime

Lệnh: `python scripts/run-mobile-native-check.py <e2e.apk> --adb <sdk-adb> --serial emulator-5562 --output <evidence-directory>`.

PASS với fixture TLS trên loopback, thông qua production gateway proxy và generated gRPC services:

- Đăng nhập qua bridge Kotlin/gRPC-Java; bearer metadata và payload UTF-8.
- 80 stream bidi: nhận phản hồi đầu tiên trước khi gửi request thứ hai, sau đó hủy khi consumer dừng; vượt giới hạn 64 call để phát hiện call không được thu hồi.
- Server trả `FAILED_PRECONDITION` trong khi input còn mở, giữ mã lỗi và thông điệp UTF-8 trên Hermes.
- Lưu refresh token trong SecureStore, dựng actor mới và khôi phục phiên bằng refresh RPC.
- Ghi/đọc nháp Protobuf với version trong SQLite native, xóa token và nháp tài khoản khi đăng xuất có bearer.

Các RPC fixture có dữ liệu tổng hợp. Chúng không xác nhận việc thu hồi session ở auth production, ghi set vào PostgreSQL hoặc luồng tập hoàn chỉnh. Native test root và CA chỉ nằm trong package `com.fitai.mobile.e2e`.

Ảnh và UI XML local: `E:/LEARN/a/scratch/fitai-mobile-e2e/runtime.png`, `runtime.xml`. Quy trình tái lập nằm trong `apps/mobile/README.md`.

## Các lỗi đã sửa từ kiểm thử

1. Bridge chờ `onReady` cho unary/server-streaming: gRPC-Java không gửi callback này với phương thức chỉ có một request. Cho phép duy nhất một message có giới hạn kích thước; giữ backpressure cho phương thức gửi nhiều message.
2. Hermes che lỗi streaming bằng `yield* delegate must have a .throw() method`: chuyển wrapper sang vòng `for await`, giữ mã lỗi gRPC và cleanup.
3. Gateway làm mất status của native trailers-only khi reverse proxy chuyển thành headers không kết thúc stream. Chuyển status/details/metadata về trailers, giữ nguyên Connect và gRPC-Web.
4. Logout mobile thiếu bearer trong khi backend yêu cầu xác thực: chụp credential của phiên cần thu hồi, refresh khi cần, không ghi credential cleanup vào phiên mới; dọn dữ liệu local và hiển thị lỗi thu hồi server riêng.

## APK preview sau khi bỏ fixture

Prebuild lại từ e2e sang preview, không dùng `--clean`: plugin đã xóa CA/XML riêng và manifest test trust. APK mới vượt qua `scripts/check-mobile-release.py --variant preview`, kiểm tra 26 thư viện ELF/ZIP 16 KB và `zipalign -c -P 16 -v 4`. Đã cài và mở đúng màn hình đăng nhập trên emulator.

- File local: `E:/LEARN/a/scratch/fitai-mobile-preview/fitai-preview-arm64.apk`.
- Kích thước: **29.128.204 bytes** (29,13 MB); không phải kích thước tải Play.
- SHA-256: `fafe74323fd4a8e04f2540ba659b5a6ebba1610fb9a12e4c2cff332b953a8b4a`.
- RPC origin: `https://180.93.42.156`; endpoint này chưa triển khai TLS/H2.
- Ký bằng debug key của template; chưa được phân phối như bản production.

## Kiểm tra tự động

- `pnpm test:mobile`: 60 test pass.
- `python -m unittest discover -s tests/mobile -p 'test_*.py'`: 5 test pass.
- `pnpm --filter @fitai/mobile exec expo install --check`: dependency đúng SDK.
- `pnpm typecheck:mobile`, `pnpm audit:mobile`, `pnpm exec oxlint --quiet apps/mobile/src tests/mobile`: pass.
- `go run github.com/rhysd/actionlint/cmd/actionlint@v1.7.7 .github/workflows/ci.yml .github/workflows/mobile.yml`: pass local; chưa thực thi workflow trên GitHub.
- Backend `make test-all`: 3.037 test pass, 0 fail, có race detector trong Docker. Chạy trên snapshot checkout riêng để không ghi đè `.env` của repo làm việc.
- Backend `make test-module MODULE=gateway`: 123 test pass, 0 fail, bao gồm regression metadata/trailers-only bổ sung.
- Backend `docker run --rm --env GOMEMLIMIT=4GiB --mount type=volume,source=fitai-mobile-go-build,target=/root/.cache/go-build fitai-app:test make lint`: pass sau sửa 4 lỗi style trong fixture; giữ nguyên toàn bộ rule của repo.
- Backend `buf lint proto`, `buf breaking proto --against <baseline-descriptor>`: pass với baseline trước migration mobile.

Backend checkpoint: `e7cd03af711d536d97d93f40daf347de01daacb4`, đã commit local và frontend pin đúng SHA này. Cần publish backend trước khi remote CI checkout được commit.

## Chốt phát hành còn thiếu

Chưa có HTTPS/H2 trên VPS `180.93.42.156`, thiết bị thật, chứng chỉ provider Android, signing/EAS project hoặc số tải AAB theo thiết bị. Chưa có đầy đủ nhóm tính năng client, AI camera/model/referee recovery, push và pipeline release/rollout. Không tuyên bố đạt các mục này.
