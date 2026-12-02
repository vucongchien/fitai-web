# Đồng bộ giao diện Android với web

## Phạm vi thay đổi

Lấy code giao diện hiện tại của `fitai-web` làm chuẩn: `app-shell`, `app-header`, `bottom-navigation`, `home-view`, `today-timeline`, `coach-status-card`, `nutrition-view`, `metric-hero` và các hàng cài đặt hồ sơ. Giữ Anybody/Atkinson, nền trắng, màu FITAI, mascot và Lucide cùng phiên bản với web.

- Thay menu nút lớn ở Home bằng native tabs: Today, Nutrition, Workout, Profile. URL hiện có được giữ nguyên qua route group. Ở checkpoint UI đầu, Arena và Community chưa có luồng mobile. Community được bổ sung ở đợt tiếp theo, xem `MOBILE_SOCIAL_VALIDATION.md`; Arena vẫn thuộc phạm vi sản phẩm cuối.
- Header chính có thương hiệu, tìm bài tập và thông báo. Stack native giữ thao tác Back ở các màn chi tiết; trang đăng nhập nằm ngoài nhóm được bảo vệ.
- Home có thẻ coach khi cần hành động, Today's Schedule và các lối tắt gọn. Khi có kế hoạch, chỉ hiển thị phiên đúng ngày theo múi giờ hồ sơ; lấy ngày riêng của phiên trước ngày chung, sắp theo giờ và cập nhật khi qua ngày/foreground. Không tạo lịch giả nếu RPC lỗi.
- Nutrition dùng bố cục vòng calories, số thực đã ghi, mục tiêu và dải macros; giữ thao tác ghi bữa ăn, pantry và lịch sử. Vòng biểu diễn tỷ lệ thực, không suy diễn mục tiêu khi backend chưa cung cấp.
- Profile ưu tiên tên/thông tin hồ sơ, mở trình sửa tên khi cần, dùng các hàng cài đặt có icon và chuyển đăng xuất vào đây.
- Các màn khác dùng chung nền, cỡ tiêu đề, nút và khoảng cách đã điều chỉnh. Không thay hợp đồng hoặc protocol nghiệp vụ.

## Giới hạn kiểm chứng

Người dùng yêu cầu kiểm thử local; không yêu cầu tài khoản production. Bộ fixture Android dùng generated gRPC qua TLS loopback, là dữ liệu tổng hợp riêng cho test. Fixture hiện chưa cung cấp Coaching/Nutrition đầy đủ, nên không được dùng lỗi/giá trị của fixture để kết luận tích hợp nghiệp vụ thật đã đạt.

Web local port 3000 có sẵn được giữ nguyên. Đăng nhập bằng route dev trả `DEV_LOGIN_FAILED` do backend local chưa sẵn sàng. Thử lấy Home bằng cookie dev tổng hợp cũng chưa có ảnh sẵn sàng trong thời hạn 90 giây. Vì vậy đối chiếu cấu trúc Home/Nutrition dựa trên component/CSS hiện tại; không tuyên bố đã so khớp hai ảnh tài khoản thật hoặc đạt pixel-perfect.

Bằng chứng build, test và ảnh Android của đợt này lưu riêng tại `scratch/fitai-mobile-ui-sync/validation.txt`; ảnh/APK đợt `fitai-mobile-activity` là bản trước khi người dùng yêu cầu sửa giao diện. Kiểm tra emulator không thay thế thiết bị thật, kiểm tra dữ liệu backend đầy đủ hoặc nghiệm thu toàn bộ chức năng client.

## Đã kiểm tra local

- `pnpm precommit`: pass đầy đủ trong 120,7 giây, gồm lint, test liên quan, typecheck web/mobile, 7 kiểm tra Python, Metro Android export và production build web. Lỗi đường dẫn `(tabs)` trên Windows được sửa bằng `cross-spawn`, giữ nguyên các bước kiểm tra.
- `pnpm exec vitest run tests/mobile --maxWorkers=2`: 182 test / 15 file pass. `pnpm --filter @fitai/mobile exec expo install --check`, `pnpm typecheck:mobile`, `pnpm audit:mobile` và `pnpm proto:check` pass; 75 contract trùng backend pin `d8fe0c94d50403e5a47b62accc67d8a3a1ea6fa4`. Pin mới chỉ sửa metadata Gitmoji; cây mã nguồn backend trùng checkpoint đã qua test, nhánh cũ được giữ nguyên và Commit Verification CI đã pass.
- APK e2e x86_64 release/R8 build và chạy trên emulator API 35. Đã quan sát chuyển 4 tab, mở thông báo/food preferences rồi Back, cuộn tới các hàng cuối Profile, đăng xuất và đăng nhập lại bằng generated gRPC/TLS local, bật/tắt hiển thị mật khẩu. Không có lỗi ReactNativeJS/AndroidRuntime trong lượt xác nhận.
- Lượt xem đầu phát hiện nội dung bị tab bar che; đã bật lại automatic insets của native tabs và xác nhận vùng cuộn dừng trước thanh điều hướng. Kiểm tra font scale 1,3/dark OS với app light; đã trả về 1,0/day và đọc lại trạng thái trước khi dừng emulator. Ảnh xác nhận: `today-final`, `profile-final`, `notifications-final`, `login-final`, `logout-final`, `profile-large-font-final`.
- Bộ quét thiết kế chỉ báo advisory màu separator; đã thay bằng đúng token steel của web. APK e2e mới có 27 thư viện native qua kiểm tra ELF/ZIP 16 KB. Đây là kiểm tra artifact, không phải số đo thiết bị trang nhớ 16 KB thật.

`pnpm peers check` còn báo peer React DOM của nhánh web tùy chọn: React mobile 19.2.3 theo SDK 57, trong khi React DOM web yêu cầu 19.2.8. Expo kiểm tra phiên bản Android vẫn pass; chưa bật xuất web cho mobile hoặc đổi phiên bản React ngoài khuyến nghị SDK.
