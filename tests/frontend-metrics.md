# Kiểm tra nguồn số liệu trên giao diện

## Mục lục

1. [Cộng đồng và hồ sơ](#cộng-đồng-và-hồ-sơ)
2. [Tập luyện và dinh dưỡng](#tập-luyện-và-dinh-dưỡng)
3. [Dữ liệu minh họa và quản trị](#dữ-liệu-minh-họa-và-quản-trị)
4. [Khi thiếu dữ liệu](#khi-thiếu-dữ-liệu)
5. [Kiểm tra lại luồng camera](#kiểm-tra-lại-luồng-camera)

## Cộng đồng và hồ sơ

- `component/thread-comments-flow.test.tsx` kiểm tra bài viết không có số lượt xem tự sinh. Bình luận nhiều cấp vẫn trả lời được và không có nút tăng lượt thích chỉ lưu trên máy. `unit/social/social-mapper.test.ts` kiểm tra ngày đăng bị thiếu không biến thành thời điểm hiện tại.
- `unit/leaderboard/leaderboard-mapper.test.ts` dùng người đứng thứ 142 ngoài danh sách đầu bảng. Chỉ giữ thứ hạng cá nhân, không suy ra tổng số vận động viên. Khi thiếu cấp, bỏ nhãn cấp.
- `unit/gamification/gamification-mapper.test.ts` kiểm tra bạn bè chỉ có thông tin xã hội. Không tự điền cấp 1 hay XP. Với mã STREAK_7, chỉ lấy trạng thái mở khóa do dịch vụ gửi.
- `unit/gamification/gamification-views.test.tsx` kiểm tra một trong hai huy hiệu đã mở khóa thì chỉ có thanh tiến độ tổng. Phân biệt chuỗi tập 0 ngày với XP chưa biết. Nếu lịch sử trả đủ giới hạn 100 buổi thì hiển thị 100+.
- `unit/profile-grpc-service.test.ts` kiểm tra dữ liệu kỷ lục vẫn đọc được khi thiếu ngày. Hồ sơ không gọi thêm lịch sử để tự tính kcal và cấp.

## Tập luyện và dinh dưỡng

- `features/progress/progress-aggregator.test.ts` cộng hai buổi có 15 và 10 hiệp trong cùng ngày theo múi giờ Việt Nam. `features/progress/progress-components.test.tsx` kiểm tra chi tiết ngày theo số hiệp thay cho thời gian ước đoán.
- `component/workout-summary-flow.test.tsx` kiểm tra mức gắng sức trung bình 7,5 trên 10 và dấu gạch khi chưa ghi nhận. Không suy ra mức mỏi từ số hiệp.
- `unit/adhoc-ai-recommendation.test.ts` kiểm tra phản hồi trống không sinh mức gắng sức 7 hoặc lời giải thích của AI. Giữ nguyên gợi ý khi có dữ liệu.
- `unit/solo-match-state.test.ts` kiểm tra trận tính giờ chưa nhận điểm thì chưa có phần trăm kỹ thuật. Khi có điểm 92, thanh hiển thị 92%. Trận tính số lần lặp vẫn dùng góc.
- `component/nutrition-view.test.tsx` kiểm tra khi chưa có mục tiêu kcal thì hiển thị thông báo tương ứng và bỏ so sánh với mục tiêu. Khi có mục tiêu, kiểm tra các trạng thái trước và sau khi đạt.
- `component/ai-adjustment-banner.test.tsx` kiểm tra khi hết thời gian chờ, trang yêu cầu tải lại một lần và mở được hướng dẫn kiểm tra. Đồng hồ phía máy khách không xác nhận việc đổi giáo án.

## Dữ liệu minh họa và quản trị

- `component/landing-page.test.tsx` kiểm tra trận 1v1 và bài đăng mẫu có nhãn minh họa. Chọn mục tiêu giảm mỡ không sinh lời hứa về mức kcal cá nhân.
- `unit/admin-user-service.test.ts` kiểm tra thao tác khóa tài khoản chỉ trả về mã và trạng thái. Khi kiểm tra thủ công, mở hồ sơ và giao dịch thiếu ngày để xác nhận không xuất hiện ngày hiện tại hoặc ngày 01/01/1970.

## Khi thiếu dữ liệu

- `unit/edge-referee.test.ts` kiểm tra khung hình không có người và khung hình bị che vai, hông. Điểm kỹ thuật và biên độ để trống. Khung hình lỗi sau hai lần squat không làm thay đổi điểm trung bình. Cảnh báo kỹ thuật khi cúi người sai vẫn hoạt động.
- `mobile/camera-recovery.test.ts` kiểm tra khôi phục hai lần lặp có bộ đếm hợp lệ nhưng thiếu điểm và biên độ. Không gửi phần trăm giả. Với plank, kiểm tra thời gian giữ tư thế tách khỏi số lần lặp và biên độ.
- `component/set-confirm-effort.test.tsx` kiểm tra hiệp nhập tay để trống số lần, thời gian, tạ và mức gắng sức ban đầu. Không cho lưu khi thiếu kết quả hoặc thiếu mức tạ bắt buộc. Camera đếm 6 lần thì giữ 6. Chỉ lưu mức gắng sức khi người dùng chọn. `mobile/workout-flow.test.tsx` kiểm tra nhập 6 lần dù giáo án yêu cầu 8 và giữ nguyên bản ghi khi chỉnh sửa.
- `unit/workout-set-measurements.test.ts` kiểm tra dữ liệu gửi khi lưu hiệp. Giữ đúng số giây đã nhập, không suy ra điểm kỹ thuật khi thiếu quan sát và gửi đủ số lần cùng điểm 0 khi camera đo được.
- `unit/home-today-routing.test.ts` kiểm tra bữa chưa ghi vẫn có tên món nhưng không hiện giờ. Bữa đã ghi hiển thị giờ trong nhật ký.
- `unit/roadmap-page.mapper.test.ts` kiểm tra lịch tuần hiện tại và danh sách tuần không tự điền thời lượng. Khi có RPE mục tiêu thì giữ nguyên. Kiểm tra thủ công bản in, chi tiết buổi tập và lịch trên điện thoại khi không có giờ hoặc thời lượng.
- `component/header-gamification-chips.test.tsx` kiểm tra ví và chuỗi ngày tập có thể thiếu độc lập. Giá trị 0 thật vẫn hiện. `component/home-streak-repair.test.tsx` kiểm tra không đề nghị chi xu khi chưa biết số dư và vẫn khôi phục được khi đủ xu.
- `unit/adhoc-ai-recommendation.test.ts` kiểm tra dòng bài tập thiếu chỉ tiêu trở về giá trị trống của hợp đồng. Kiểm tra thủ công ô nhập số hiệp và số lần phải chờ người dùng nhập trước khi áp dụng.

## Kiểm tra lại luồng camera

- `component/live-camera-completion.test.tsx` kiểm tra React Strict Mode hủy lần mở đầu và chỉ chuẩn bị mô hình cho luồng đang hoạt động. `unit/get-live-session-data.test.ts` kiểm tra bộ 12 bài tập thử dùng mô hình YOLO có sẵn trong repo.
- Trên `localhost:3000/workouts/live/ai-12-exercises`, kiểm tra camera mô phỏng có video, mô hình tải thành công và nút thử lại mở lại hiệp. Khi từ chối quyền, nhập 4 lần cho mục tiêu 5, bỏ qua thời gian nghỉ và kiểm tra hiệp kế tiếp có ô trống.

- `component/live-camera-completion.test.tsx` chạy màn hình tập với tín hiệu camera mô phỏng. Đạt 6 lần rồi tập thêm lần thứ 7 phải dời thời điểm kết thúc, chỉ lưu một lần. Tạm dừng phải hủy lần lưu đang chờ. Bài có tạ phải chờ xác nhận tải thực tế. Khi mất hình sau 4 lần, kiểm tra số lần và điểm 0 vẫn đến bước lưu.
- Cùng file trên kiểm tra hết đồng hồ nhưng mới giữ đúng 12 trên 15 giây thì phải chờ camera. Khi tập thủ công, đồng hồ kết thúc hiệp mà không cần camera.
- `unit/edge-referee.test.ts` kiểm tra ngưỡng đo biên độ của 9 bài đếm lần và 3 bài tính giờ. Dùng chuỗi khung xương để kiểm tra squat, plank và chống đẩy. Kiểm tra bằng video thật là bộ benchmark riêng.
- `component/live-active-screen.test.tsx` kiểm tra thiếu mục tiêu vẫn hiện số lần đã đếm, không tạo mẫu số 0. Thời gian camera xác nhận ban đầu là 0 giây. `component/set-confirm-effort.test.tsx` giữ đơn vị giây khi bài giữ tư thế thiếu thời lượng mục tiêu.
- `mobile/camera-recovery.test.ts` kiểm tra tạo yêu cầu lưu 2 lần hoặc 12 giây khi thiếu điểm kỹ thuật. `mobile/workout-flow.test.tsx` kiểm tra bản nháp giữ số lần không kèm điểm và vẫn sửa được bản ghi thủ công cũ có góc camera.
- `unit/home-today-routing.test.ts` và `component/today-timeline.test.tsx` kiểm tra từ lịch sử tới thẻ buổi tập gần nhất với điểm chưa có, điểm 0 và điểm dương. `unit/training-load.test.ts` kiểm tra điểm kỹ thuật 0 được tính vào trung bình và mức gắng sức chưa đánh giá được loại ra.
