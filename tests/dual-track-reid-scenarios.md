# Dual-Track Re-ID & Viewpoint Estimation Test Plan & Scenarios

Tài liệu kịch bản kiểm thử cho hệ thống **Tracking Đa đối tượng, Khóa mục tiêu Re-ID (Pose + OSNet)** và **Dự đoán góc nhìn Camera (`front` vs `side`)**.

---

## Mục lục

1. [Kịch bản 1: Khởi tạo và Khóa mục tiêu ban đầu](#kịch-bản-1-khởi-tạo-và-khóa-mục-tiêu-ban-đầu)
2. [Kịch bản 2: Bám dính mục tiêu khi có người lạ xuất hiện](#kịch-bản-2-bám-dính-mục-tiêu-khi-có-người-lạ-xuất-hiện)
3. [Kịch bản 3: Phục hồi mục tiêu qua Re-ID Cosine Similarity trong 45 frame](#kịch-bản-3-phục-hồi-mục-tiêu-qua-re-id-cosine-similarity-trong-45-frame)
4. [Kịch bản 4: Chặn người lạ cướp quyền điều khiển bài tập](#kịch-bản-4-chặn-người-lạ-cướp-quyền-điều-khiển-bài-tập)
5. [Kịch bản 5: Timeout 45 frame khi mất dấu và tự động khóa người mới](#kịch-bản-5-timeout-45-frame-khi-mất-dấu-và-tự-động-khóa-người-mới)
6. [Kịch bản 6: Giải mã YOLO Pose Đa đối tượng với Non-Maximum Suppression (NMS)](#kịch-bản-6-giải-mã-yolo-pose-đa-đối-tượng-với-non-maximum-suppression-nms)
7. [Kịch bản 7: Dự đoán Góc nhìn Camera (Front vs Side)](#kịch-bản-7-dự-đoán-góc-nhìn-camera-front-vs-side)

---

### Kịch bản 1: Khởi tạo và Khóa mục tiêu ban đầu

- **Mục tiêu**: Xác nhận hệ thống tự động khóa người có diện tích bounding box lớn nhất (ở gần camera nhất).
- **Đầu vào**: Frame đầu tiên có 2 người (Person 1 diện tích 2500px², Person 2 diện tích 8000px²).
- **Kỳ vọng**: `targetId` được gán bằng `Person 2`, lưu vector đặc trưng `targetEmbedding`, trạng thái trả về `"LOCKED"`.

### Kịch bản 2: Bám dính mục tiêu khi có người lạ xuất hiện

- **Mục tiêu**: Người tập đang thực hiện set tập, một người lạ to lớn hơn đi ngang qua hoặc đứng cạnh.
- **Đầu vào**: Frame tiếp theo có 2 người (`targetId` cũ và `strangerId` mới).
- **Kỳ vọng**: Hệ thống vẫn giữ vững `targetId` của người tập cũ, không bị nhảy sang người lạ.

### Kịch bản 3: Phục hồi mục tiêu qua Re-ID Cosine Similarity trong 45 frame

- **Mục tiêu**: Người tập bị che khuất thoáng qua hoặc tracker bị mất ID cũ.
- **Đầu vào**: `targetId` cũ không còn trong danh sách; có người mới mang vector tương đồng `similarity >= 0.65`.
- **Kỳ vọng**: Hệ thống khôi phục mục tiêu sang ID mới, cập nhật `lastKnownBbox`, đặt lại bộ đếm `framesSinceLost = 0`.

### Kịch bản 4: Chặn người lạ cướp quyền điều khiển bài tập

- **Mục tiêu**: Người tập rời khỏi khung hình hoặc bị che khuất, người lạ đi vào với độ tương đồng `similarity < 0.65`.
- **Đầu vào**: Người tập biến mất, người lạ xuất hiện với `sim = 0.15`.
- **Kỳ vọng**: Trạng thái chuyển sang `"SEARCHING"`, từ chối người lạ, không phát sinh rep hay lỗi form cho người lạ.

### Kịch bản 5: Timeout 45 frame khi mất dấu và tự động khóa người mới

- **Mục tiêu**: Người tập cũ đã rời khỏi hoàn toàn quá 45 frame (1.5 giây).
- **Đầu vào**: 46 frame không có ai, frame 47 xuất hiện người mới.
- **Kỳ vọng**: Hệ thống reset mục tiêu cũ và tự động khóa ngay người mới mà không cần ngưỡng tương đồng similarity (`status = "TIMEOUT_RESET"`).

### Kịch bản 6: Giải mã YOLO Pose Đa đối tượng với Non-Maximum Suppression (NMS)

- **Mục tiêu**: Loại bỏ các anchor trùng lặp cùng phát hiện 1 người.
- **Đầu vào**: Output tensor gồm 2 anchor trùng nhau cho Person 1 (IoU > 0.8) và 1 anchor cho Person 2.
- **Kỳ vọng**: Hàm `decodeYoloPoseMulti` trả về đúng 2 người riêng biệt.

### Kịch bản 7: Dự đoán Góc nhìn Camera (Front vs Side)

- **Mục tiêu**: Phân biệt góc nhìn chính diện (`front`) và góc nhìn nghiêng (`side`) dựa trên tỉ lệ vai và hông.
- **Kỳ vọng**:
  - Tỉ lệ vai $R_{\text{sh}} \ge 0.35 \implies$ Trả về `"front"`.
  - Tỉ lệ vai $R_{\text{sh}} < 0.35$ và hông $R_{\text{hip}} < 0.32 \implies$ Trả về `"side"`.
