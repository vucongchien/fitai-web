# Lịch trình hôm nay

## Mục lục

- [Ngày nghỉ](#ngày-nghỉ)
- [Ngày có lịch](#ngày-có-lịch)

## Ngày nghỉ

Trong `today-timeline.test.tsx`, truyền danh sách trống và tìm lời nhắn cùng hai liên kết
theo vai trò và tên hiển thị. “Xem lịch tuần” dẫn đến `/roadmap` và “Tập thêm” dẫn đến
`/workouts/adhoc`. Khi cập nhật sang ngày có lịch, lời nhắn và cả hai liên kết này biến mất.

## Ngày có lịch

Kiểm tra bốn bữa ăn và một buổi tập hiển thị đúng giờ, tên và mô tả. Mỗi mục có liên kết
đến trang tương ứng. Phần mô tả không lặp lại nhãn trạng thái đã hoàn thành hoặc đã lên lịch.
