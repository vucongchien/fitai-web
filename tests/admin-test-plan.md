# Kịch bản Kiểm thử Module Admin (Admin Test Plan)

Tài liệu này tổng hợp mục lục và chi tiết các kịch bản kiểm thử (Unit Tests & Component Tests) cho module Admin trong dự án FitAI Web.

---

## 📋 Mục lục Test Suites

1. [Admin Exercise Service Unit Tests (`tests/unit/admin-exercise-service.test.ts`)](#1-admin-exercise-service-unit-tests)
2. [Admin User Service Unit Tests (`tests/unit/admin-user-service.test.ts`)](#2-admin-user-service-unit-tests)
3. [Admin UI Component Tests (`tests/component/admin-table.test.tsx`)](#3-admin-ui-component-tests)
4. [Lịch sử tập và kỷ lục của người dùng](#4-lịch-sử-tập-và-kỷ-lục-của-người-dùng)
5. [Thống kê tập luyện](#5-thống-kê-tập-luyện)

---

## 1. Admin Exercise Service Unit Tests

- **File**: `tests/unit/admin-exercise-service.test.ts`
- **Mục tiêu**: Kiểm tra logic xử lý dữ liệu bài tập trong Admin, phân trang Infinite Scroll (Cursor Pagination), các bộ lọc và các hàm mutation status (`approve`, `archive`, `create`, `update`, `delete`).

### Kịch bản chi tiết:

1. `fetchAdminExercises`:
   - [x] Lấy trang đầu tiên thành công với `limit` chỉ định và trả về `nextCursor`.
   - [x] Lấy trang tiếp theo bằng `cursor` hợp lệ.
   - [x] Lọc danh sách theo từ khóa tìm kiếm (`q`).
   - [x] Lọc danh sách theo 4 trạng thái: `created`, `submittedForApproval`, `approved`, `archived`.
   - [x] Lọc danh sách theo `bodyPartId`, `equipmentId`, `difficulty`.
2. `approveExercise`:
   - [x] Đổi trạng thái bài tập từ `created` hoặc `submittedForApproval` sang `approved`.
3. `archiveExercise`:
   - [x] Đổi trạng thái bài tập sang `archived`.
4. `createExercise` & `updateExercise`:
   - [x] Tạo bài tập mới với trạng thái mặc định `created`.
   - [x] Cập nhật thông tin bài tập thành công.
5. `deleteExercise`:
   - [x] Xóa bài tập khỏi danh sách thành công.

---

## 2. Admin User Service Unit Tests

- **File**: `tests/unit/admin-user-service.test.ts`
- **Mục tiêu**: Kiểm tra phân trang người dùng, lọc theo `role` (`admin`/`coach`/`user`), lọc theo `status` (`active`/`banned`), và action `toggleUserStatus`.

### Kịch bản chi tiết:

1. `fetchAdminUsers`:
   - [x] Lấy danh sách phân trang người dùng.
   - [x] Tìm kiếm người dùng theo tên hoặc email.
   - [x] Lọc người dùng theo `role` và `status`.
2. `toggleUserStatus`:
   - [x] Chuyển đổi trạng thái giữa `active` và `banned`.

---

## 3. Admin UI Component Tests

- **File**: `tests/component/admin-table.test.tsx`
- **Mục tiêu**: Kiểm tra việc render của Admin Table với các trạng thái Loading, Empty, Error và Data.

### Kịch bản chi tiết:

1. Render Table:
   - [x] Hiển thị đúng danh sách cột và các dòng dữ liệu.
   - [x] Hiển thị Skeleton Loading khi đang tải dữ liệu.
   - [x] Hiển thị Empty State khi danh sách trả về rỗng.
   - [x] Trigger callback nạp trang tiếp theo khi element Sentinel đi vào viewport.
   - [x] Do not trigger another page while the sentinel remains in the viewport after a page load; wait for it to leave and re-enter.

## 4. Lịch sử tập và kỷ lục của người dùng

- `tests/unit/admin-user-training-service.test.ts` kiểm tra từ chối phiên thiếu quyền, chuyển đúng token và mã người dùng vào RPC, phân trang 20 buổi và truyền lỗi RPC cho giao diện.
- Test service kiểm tra tra tên bài, dùng mã bài khi danh mục không còn dữ liệu và sắp kỷ lục có ngày theo thứ tự mới nhất.
- `tests/component/admin-user-training.test.tsx` kiểm tra liên kết sang trang riêng có giữ bộ lọc, mở trực tiếp URL theo tab, chuyển tab bằng bàn phím, sao chép mã buổi tập và giữ danh sách khi tải thêm lỗi. Khi mở người dùng khác, tab Tài khoản được chọn và dữ liệu kỷ lục tải theo mã người mới.
- `tests/unit/admin-user-service.test.ts` kiểm tra mở thẳng theo ID khi tìm kiếm backend chỉ khớp tên/email, đối chiếu đúng ID qua các trang và trả rỗng cho ID không tồn tại.
- `tests/unit/admin-workout-coins-service.test.ts` kiểm tra lọc giao dịch thưởng theo mã buổi và đúng chủ ví, tiếp tục phân trang, mở đúng giao dịch cũ và giữ lỗi RPC khác với sổ cái rỗng.
- Test giao diện kiểm tra số FitCoins xuất hiện ngay ở buổi tập, liên kết mở chi tiết trong Ví, và các trạng thái giao dịch chưa tìm thấy hoặc lỗi tải.
- `tests/unit/admin-gamification-service.test.ts` và `tests/component/admin-user-wallet.test.tsx` phân biệt lỗi RPC với số dư 0 và sổ cái rỗng, kiểm tra thử lại từng khối và số dư cũ khi làm mới bị lỗi.
- Trên staging, thử cả hai RPC với phiên admin và một tài khoản thường. Xác nhận admin đọc đúng tài khoản đích và tài khoản thường nhận từ chối từ Gateway/Core.

## 5. AI & Token của Coaching và Dinh dưỡng

- [ ] Mở `/admin/ai-usage` với tài khoản Admin. Chọn Coaching hoặc Dinh dưỡng, chuyển giữa 7 và 30 ngày, lọc theo model và tính năng rồi đối chiếu tổng lượt gọi và token với các dòng đang hiển thị.
- [ ] Tạo một yêu cầu Coaching trên môi trường kiểm thử. Đếm các lượt gọi model thực tế, kể cả fallback, và so token vào/ra với bảng. Ngày tính theo giờ Việt Nam.
- [ ] Tạo một lượt không có usage từ provider. Lượt đó vẫn được đếm, phần token hiện dấu `—` khi nhóm chưa có số đo. Token 0 do provider báo vẫn hiện 0.
- [ ] Mô phỏng RPC lỗi và thử lại. Kiểm tra kỳ rỗng, bảng trên màn nhỏ, và quyền từ chối tài khoản thường.
- [ ] Mở `/admin/ai-usage?module=nutrition` và xác nhận Dinh dưỡng được chọn. Mô phỏng RPC Nutrition lỗi, thử lại và kiểm tra số liệu Coaching vẫn tải độc lập.
- Test component nằm ở `tests/component/admin-model-usage.test.tsx`.

## 6. Tổng quan Admin

- [ ] Mở trực tiếp `/admin` và xem tổng người dùng, tài khoản bị khóa, tổng token và lượt gọi Coaching 7 ngày.
- [ ] So tối đa ba đường tính năng và đường **Tổng token Coaching** với các dòng cùng kỳ trong **AI & Token**. Đường tổng gồm cả tính năng ngoài biểu đồ. Chỉ hiển thị đường cho tính năng đã có lượt gọi. Ngày có lượt gọi nhưng thiếu toàn bộ số liệu token phải để khoảng trống trên đường tương ứng.
- [ ] Đối chiếu card lượt gọi, token vào/ra và đường **Dinh dưỡng** với báo cáo Dinh dưỡng cùng kỳ. Mở card Dinh dưỡng để kiểm tra báo cáo tự chọn đúng nhóm.
- [ ] Bật tắt từng đường ngay trên chú giải. Đường **Tổng token Coaching** và các card giữ nguyên số liệu khi ẩn một tính năng. Khi ẩn hết đường, biểu đồ nhắc chọn đường.
- [ ] Làm lỗi một nguồn dữ liệu. Card của nguồn lỗi hiện `—`, nguồn còn lại giữ số liệu, nút **Thử lại** tải lại trang.
- [ ] Kiểm tra điều hướng từ các card và bố cục ở độ rộng 390 px.
- Test tổng hợp nằm ở `tests/unit/admin-overview-usage.test.ts`. Test bật tắt đường nằm ở `tests/component/admin-overview-usage-chart.test.tsx`. Test lấy số tài khoản nằm ở `tests/unit/admin-user-service.test.ts`.

## 7. Thống kê tập luyện

- **Trang**: `/admin/insights/training`, RPC `AdminGetTrainingStats` (kỳ 7 hoặc 30 ngày theo giờ Việt Nam).
- Tên bài lấy bằng một lần gọi `ExerciseService.BatchGetExercises` (tối đa 100 id mỗi lần), không gọi `GetExercise` theo từng bài.
- `tests/unit/admin-user-training-service.test.ts` kiểm tra từ chối phiên không phải admin và kỳ khác 7/30 trước khi gọi RPC, tra tên trong một lần gọi và bỏ qua id không còn tồn tại, giữ nguyên số lượt khi tra tên thất bại (trả `exerciseNames: null`), truyền lỗi backend thay vì trả số 0; kỷ lục cá nhân báo lỗi khi tra tên thất bại và chia lô khi quá 100 id.
- `tests/unit/admin-training-stats.test.ts` kiểm tra tỷ lệ hoàn thành chỉ tính trên buổi đã kết thúc (không gồm buổi đang tập) và phân biệt "chưa có dữ liệu" với 0%.
- `tests/component/admin-training-stats.test.tsx` kiểm tra:
  - [x] Trạng thái đang tải, sau đó hiển thị tỷ lệ trong kỳ, tổng số buổi, top bài có liên kết sang danh mục và bài không còn tên hiển thị bằng mã, không có liên kết.
  - [x] Lỗi lần tải đầu hiển thị cảnh báo (không hiển thị như kỳ rỗng) và nút Thử lại tải được dữ liệu.
  - [x] Trạng thái rỗng khi kỳ không có buổi tập hoặc set nào.
  - [x] Không tra được tên bài: vẫn hiện số lượt, có cảnh báo và nút Thử lại tải lại tên.
  - [x] Số lượt dùng dạng số ít/số nhiều đúng ("1 play", "4 plays").
  - [x] Đổi sang kỳ 30 ngày gọi lại RPC với `rangeDays: 30` và hiển thị đủ 30 ngày.
- `tests/e2e/admin-training-stats.spec.ts` (chạy khi có `ADMIN_E2E_BASE_URL` và tài khoản trong `ADMIN_E2E_ADMIN_*`, `ADMIN_E2E_MEMBER_*`): admin đổi kỳ 30 → 7 → 30 liên tục mà top bài vẫn có tên và liên kết; tài khoản thường thấy trang 403.
- Trên staging, mở trang bằng tài khoản admin và tài khoản thường. Xác nhận tài khoản thường bị Gateway/Core từ chối, và số liệu khớp với truy vấn trực tiếp trên PostgreSQL cho cùng kỳ.
