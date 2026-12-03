# Các luồng client thiết yếu

Ưu tiên theo chỉ đạo mới: hoàn thiện chức năng trước; không tiếp tục các lượt polish UI hoặc tối ưu kích thước.

## Đã bổ sung

- Tài khoản: đăng ký theo luồng OTP của web, gửi lại có cooldown, kiểm tra mã/hết hạn, quên mật khẩu, đặt lại bằng reset token và đổi mật khẩu từ Profile. Chỉ chuyển bước khi có acknowledgment hợp lệ; không tự phát lại thao tác khi mất phản hồi. Mật khẩu/OTP/reset token chỉ nằm trong bộ nhớ màn hình, không lưu vào nháp hay URL.
- Tập thủ công: chọn nhiều bài từ catalog có phân trang, giữ lựa chọn khi tìm tiếp, bỏ chọn và tạo prescription bằng API thật rồi mở kế hoạch để xem/bắt đầu. Kiểm tra plan ID/chủ thể trước khi điều hướng. Hiện builder chỉ chọn bài tính reps; ghi thời lượng cần bổ sung contract trước khi bật bài tính giây.
- Chấn thương: xem lịch sử, báo theo vùng/side/severity/notes và xác nhận hồi phục. Cả ghi mới và hồi phục đều đọc lại lịch sử đúng tài khoản trước khi báo thành công; giữ nội dung nếu chưa rõ kết quả hoặc reload thất bại.
- Coach: job tạo kế hoạch thay thế vẫn hiển thị và hủy được khi đang có kế hoạch cũ; khi job thành công, cập nhật cache chung để Home/Workout/Schedule đọc kế hoạch mới.
- Vòng đời thao tác: rời màn hình hủy request đang gửi; không điều hướng hoặc chấp nhận phản hồi muộn của màn đã đóng. Không có hàng đợi tự gửi lại mutation.

## Bằng chứng và giới hạn

Test DOM/generated fixtures kiểm tra input, duplicate taps, missing/foreign acknowledgments, cancellation, draft preservation, injury read-back và coach lifecycle. Các adapter này không chứng minh layout hoặc provider delivery trên điện thoại.

`tests/local/account.spec.ts` đã pass qua gateway/Core/PostgreSQL riêng: OTP, đăng ký/login, đổi mật khẩu, reset và từ chối dùng lại OTP/reset token theo thứ tự. Mã OTP chỉ được đọc từ outbox của đúng tài khoản `example.invalid` trong DB local cố định; chưa chứng minh SMS/email delivery hoặc đồng thời nhiều lần verify. Contract đăng ký hiện chưa nhận proof OTP nên backend chưa ràng buộc verification vào Register; client giữ luồng web, không tuyên bố đã sửa giới hạn bảo mật server này.

`tests/local/health.spec.ts` đã pass: tạo tài khoản local, chờ profile projection, báo chấn thương, đọc lại và hồi phục bằng API thật. Chưa nghiệm thu thay đổi kế hoạch AI do chấn thương. Builder nhiều bài đã có test client; local Core hiện chưa có service Coaching/AI chạy riêng nên chưa chứng minh hành trình tạo kế hoạch qua local gateway.

Camera/AI hoàn chỉnh, thời lượng, Arena/challenge, OAuth, push, upload ảnh từ máy, nháp chưa gửi qua process death và ký/phát hành vẫn còn việc. Community xem `MOBILE_SOCIAL_VALIDATION.md`. Mục tiêu toàn bộ client chưa hoàn tất; chưa rollout backend mới lên VPS.

## Kiểm tra trước commit

`pnpm precommit` đã pass trong 145,4 giây: audit, lint, test liên quan, typecheck web/mobile, 7 test Python và Metro Android export. Pipeline tự bỏ web production build vì không đổi mã web. `pnpm exec vitest run tests/mobile --maxWorkers=2` chạy lại sau sửa các assertion signal: 245 test / 22 file pass. Những lượt lỗi đầu là assertion vẫn đòi đúng object signal cũ; hiện kiểm tra signal dành riêng cho màn và cả hủy theo tài khoản/rời màn.

Backend `make test-module MODULE=social`, `make test-all` (3.100 pass), `make lint` (19 linters), `buf lint proto`, `buf breaking proto --against <baseline>` và đối chiếu source với snapshot đã pass. Lint lần đầu thiếu RAM, các lượt giới hạn CPU thấp quá timeout; đã chạy đủ với tài nguyên hữu hạn và cache, sửa hai lỗi shadow rồi chạy lại tests/lint thành công, không tắt linter hoặc bypass hook. Backend đã publish `027c2e5ea412cb8e74fef362e413e8203ba35164`; contract schema không đổi.

## Android và bổ sung chức năng cuối lượt

APK e2e x86_64 release/R8 build pass (5m50s), 34.585.304 byte, SHA256 `7c213dac6fb5f34e21ff62f6069da8034256fc16a2106f4ea0bc364ebe636a3c`; 29 thư viện qua kiểm tra ELF/ZIP 16 KB. Trên emulator API 35 với Core/gateway/PostgreSQL local thật: OTP → đăng ký → đăng nhập, báo chấn thương → đọc lại → xác nhận hồi phục và tìm người Community đã pass. Mã OTP lấy riêng từ outbox của tài khoản test, không chứng minh SMS/email delivery. Test driver cần nhập OTP theo vị trí đã quan sát vì bộ đếm gây uiautomator chờ idle; dialog Android dùng nhãn uppercase. Không sửa app để né hai vấn đề targeting của test driver.

Theo chỉ đạo giảm kiểm thử và ưu tiên chức năng, sau checkpoint APK trên đã nối thêm: yêu cầu AI gợi ý buổi tập theo mô tả/thời gian, lưu nguyên prescription để review; chia sẻ buổi tập đã hoàn thành với public/followers; ảnh/video hướng dẫn từ catalog. Các luồng dùng API/generated message hiện có và khóa mutation/cancellation chung. Đã qua `pnpm typecheck:mobile` và `pnpm audit:mobile`; chưa chạy nghiệm thu riêng ba luồng này hoặc build lại APK, chưa xác nhận Coaching/AI local/VPS. APK trên không chứa ba bổ sung sau cùng.

Không chạy thêm vòng polish, benchmark kích thước hay test suite thủ công mở rộng sau chỉ đạo. Commit giữ pipeline bắt buộc của repo; các chức năng camera AI, thời lượng, Arena, OAuth/push/upload và nháp bền vững vẫn thuộc mục tiêu đang thực hiện.
