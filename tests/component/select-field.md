# Kiểm thử menu chọn và viền focus

## Mục lục

1. [Menu dùng chung](#menu-dùng-chung)
2. [Dữ liệu sau khi chọn](#dữ-liệu-sau-khi-chọn)
3. [Kiểm tra trên trình duyệt](#kiểm-tra-trên-trình-duyệt)

## Menu dùng chung

Trong `select-field.test.tsx`, di chuyển từ mục thứ hai xuống cuối danh sách rồi về đầu.
Phím mũi tên chỉ chuyển focus. Chọn mục đầu phải trả về số 0, giữ form chưa gửi
và đưa focus về nút mở. Khi không có lựa chọn, nút phải bị vô hiệu hóa.

## Dữ liệu sau khi chọn

- `create-post-modal.test.tsx` kiểm tra cả ba mức hiển thị. Biểu tượng và mũi tên
  cùng nằm trong nút nhận focus. Bài đăng phải dùng đúng mức đã chọn.
- `invite-lobby-view.test.tsx` kiểm tra lời mời công khai, chọn bạn và quyền xem khi chia sẻ.
- `../unit/availability-scheduler.test.tsx` kiểm tra việc đổi giờ bắt đầu và kết thúc của thứ Hai.
- `admin-model-usage.test.tsx` kiểm tra các bộ lọc và khoảng thời gian gửi tới dịch vụ.
  `admin-training-stats.test.tsx` kiểm tra đủ 30 ngày sau khi đổi khoảng thời gian.
- `../features/progress/training-cards.test.tsx` kiểm tra nhãn và giá trị của bộ lọc cơ và bài tập cũ.

## Kiểm tra trên trình duyệt

jsdom không hỗ trợ mở popover. Trên Chromium, dùng Tab tới nút chọn người xem,
kiểm tra viền bao cả biểu tượng và mũi tên. Mở bằng Enter, chọn bằng phím mũi tên
và Enter. Mở lại rồi nhấn Escape để giữ nguyên lựa chọn. Tab phải chuyển sang
ô nội dung. Bấm lại nút hoặc bấm ra ngoài phải đóng menu.

Thử màn hình rộng 320, 390 và 1280 px. Menu phải nằm trong màn hình.
Với danh sách giờ dài, mục đang chọn phải hiện khi mở. Trong hộp đổi mật khẩu,
gửi form trống và kiểm tra viền báo lỗi bao cả nút hiện mật khẩu.
