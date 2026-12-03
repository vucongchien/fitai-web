# Community Android và backend local

## Phạm vi

Bổ sung tab Community thứ năm, For You/Following, đọc bài/ảnh HTTPS/workout/sponsored, đăng bài với ba mức riêng tư, bình luận/reply/xóa nội dung của mình, bốn reaction, tìm người/bài, hồ sơ xã hội và followers/following. Dùng generated SocialService trên transport gRPC native hiện có. Sponsored chỉ đọc nội dung dành cho client, không đưa quản trị partner vào mobile.

Giao diện lấy cấu trúc web Community làm chuẩn: nền trắng, hàng bài viết phẳng, avatar/tên/ngày, tab gạch chân, font/màu/icon FITAI; tìm kiếm và kết nối dùng cùng thanh tab. Native tabs Android hiện đã đủ năm mục; không thêm mục thứ sáu khi triển khai Arena.

Ảnh chỉ nhận URL HTTPS không có credential, dùng expo-image tương thích SDK 57, tắt cache cho ảnh/ảnh đại diện có thể thuộc nội dung riêng tư và có trạng thái tải lỗi. Nhập liên kết ảnh chưa thay thế chọn ảnh/upload từ máy, zoom hoặc chia sẻ bài ra ngoài.

## Quyền và trạng thái ghi

Kiểm thử local phát hiện backend trả bài PRIVATE trong hồ sơ/feed Following. Đã thêm quy tắc visibility tại domain, lọc danh sách theo người xem và quan hệ follow, cùng kiểm tra quyền đọc bài trước khi đọc/ghi bình luận và reaction. Khi không xác định được quan hệ follow, trả lỗi thay vì lộ nội dung. Cursor vẫn theo trang nguồn: một trang có thể ít hoặc không có bài hiển thị; client vẫn có thể tải trang tiếp theo.

Social gRPC giữ PermissionDenied/NotFound/InvalidArgument cho lỗi xác định; lỗi lưu không rõ kết quả giữ Internal. Bản mobile không tự phát lại mutation. Xác nhận tạo bài/bình luận phải có ID và đúng chủ thể; kết quả không chắc chắn khóa thao tác và giữ nội dung nhập trong màn hình. Comment draft sống qua đổi mục reply hoặc đọc lại thất bại; bỏ nội dung chưa gửi là thao tác tường minh sau khi đọc lại thành công.

Backend giữ follow/reaction khoảng 5 giây trước khi flush. Mobile báo request được chấp nhận rồi đọc lại tối đa 15 giây, không dùng reactionCount mặc định bằng 0 trong response để báo đã lưu. Chưa có idempotency key, nháp social bền vững qua đóng màn/app hoặc đối soát mutation qua lần khởi động lại; không tuyên bố giải quyết được mất phản hồi qua process death.

## Kiểm chứng

- `pnpm exec vitest run tests/mobile --maxWorkers=2`: 207 test / 17 file pass ở lần chạy trước native; gồm account isolation, cursor, privacy input, HTTPS, composer và draft/unknown-write behavior. DOM adapters kiểm tra hành vi, không chứng minh UI native.
- `pnpm exec vitest run --config vitest.local.config.mts --maxWorkers=1`: một hành trình thật qua public gateway/Core/PostgreSQL pass sau sửa quyền. Hai tài khoản mới kiểm tra public/followers/private, ownership, profile/Following không lộ bài riêng tư, chặn đọc/ghi tương tác bài ẩn, phân trang, reply, reaction/follow hội tụ, tìm và xóa. Có log tái hiện lỗi quyền trước bản sửa.
- Backend unit/query/SQLite E2E có các test quyền xem và giữ error cause. Full suite backend 3.100 test, module Social và 19 linters đã pass; toàn bộ mobile hiện 245 test pass. Backend pin `027c2e5ea412cb8e74fef362e413e8203ba35164`, schema không đổi. APK e2e đầu đã chạy feed/đăng bài riêng tư và đọc lại reaction qua gRPC native với backend local; 29 thư viện qua kiểm tra ELF/ZIP 16 KB. Artifact essentials cuối đã xác nhận đăng ký/OTP/login, báo/hồi phục chấn thương và tìm người Community trên emulator API 35 bằng backend local thật; xem `MOBILE_ESSENTIALS_VALIDATION.md`.

Backend local dùng DB riêng `fitai_mobile_local_20261202`, Redis riêng, gateway/Core chỉ bind loopback và Nginx TLS test riêng. Chỉ chia sẻ broker Kafka test hiện có, nên dừng Core local trước khi chạy Make test. Credential và CA/key dùng cho test nằm ngoài repo trong `scratch/fitai-mobile-social`; CA chỉ được trust ở package e2e cho emulator. Chưa rollout backend mới lên VPS, chưa nghiệm thu thiết bị thật hoặc Community đầy đủ tương đương web.
