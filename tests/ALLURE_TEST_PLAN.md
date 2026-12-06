# Kế hoạch Kiểm thử Allure & Sổ tay Bảo vệ Test Core (`fitai-web`)

Tài liệu này mô tả cấu trúc **Allure Report 3** (`allure@3.33.0`, `allure-vitest@3.16.0`, `allure-playwright@3.16.0`) cho dự án **FITAI Web** và tổng hợp các kịch bản kiểm thử trọng tâm phục vụ thuyết trình / bảo vệ đồ án tốt nghiệp.

---

## 1. Kiến trúc Kiểm thử & Số liệu Thực đo (06/12/2026 — Thuần FITAI Web)

Phạm vi báo cáo Allure được lọc **thuần Web (`fitai-web`)**, loại trừ toàn bộ `tests/mobile/**` của ứng dụng di động để tập trung 100% vào luận văn Frontend Web.

| Tầng kiểm thử (`layer`)    | Framework                              | Số test case trong Allure | Phạm vi bảo vệ                                                                                                                                                                                                                                             |
| :------------------------- | :------------------------------------- | :-----------------------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Unit**                   | Vitest `4.1.10`                        |          **930**          | Thuật toán AI Pose/ONNX, AST Rule Engine, One-Euro filter, Re-ID, mappers, server actions, single-flight auth, security headers                                                                                                                            |
| **Component**              | Vitest + React Testing Library         |          **450**          | Luồng tương tác UI (Đăng nhập/OAuth, Live Workout, Progress Charts, Nutrition, Social Share, 1v1 Duel, Admin/Partner)                                                                                                                                      |
| **E2E Public Smoke**       | Playwright `1.62.1` (Desktop Chromium) |           **4**           | Render SSR thực tế trên Next.js 16.5 standalone (`/`, `/vi`, `/guides`, `/lab`, `/login`), kiểm tra 1 thẻ `<h1>`, 0 `pageerror`, endpoint SEO/AEO/GEO (`/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/knowledge.json`) kèm **5 ảnh chụp màn hình PNG thật** |
| **Tổng cộng trong Allure** | **Vitest + Playwright**                |  **1,384 passed (100%)**  | **94 Blocker · 653 Critical · 637 Normal** · **2 lượt lịch sử Trend**                                                                                                                                                                                      |

### Tóm tắt độ phủ mã nguồn Web `src/` (gắn trong bảng `Environment` của Allure)

Allure Report là báo cáo thực thi kiểm thử (không có sẵn giao diện soi phủ từng dòng code như Vitest V8 HTML / SonarQube). Khi chạy kèm cờ `--with-coverage`, script tự động nạp 4 chỉ số phủ mã Web `src/` từ Vitest V8 vào bảng `Environment` trên trang Overview của Allure:

- **Lines:** `63.01%` (`9,855 / 15,640`) · **Statements:** `62.09%` (`10,291 / 16,574`) · **Branches:** `57.42%` (`8,031 / 13,985`) · **Functions:** `55.44%` (`2,062 / 3,719`)
- Báo cáo chi tiết từng file / từng dòng code: `coverage/index.html` (Vitest V8 HTML).

### Phân bổ theo 7 Epic nghiệp vụ Web (`Behaviors`)

|  #  | Epic                                 | Số test case | Trọng tâm nghiệp vụ                                                                                                                           |
| :-: | :----------------------------------- | :----------: | :-------------------------------------------------------------------------------------------------------------------------------------------- |
|  1  | **Core AI Vision & Live Workout**    |   **400**    | YOLO26n-pose decode, One-Euro filter, Pose metrics, Formula AST Engine, EdgeReferee v2, Dual-track Re-ID, Live session & guards               |
|  2  | **Social, Challenge & Gamification** |   **228**    | Đấu 1v1 (Solo/Duel), chia sẻ buổi tập & thưởng FitCoins, bảng xếp hạng, cộng đồng, bình luận, thông báo                                       |
|  3  | **Auth, Security & Transport**       |   **193**    | OAuth Google/Facebook, OTP, quên mật khẩu chống enumeration, BFF `/rpc` single-flight 401 refresh, Edge proxy, security headers, WebTransport |
|  4  | **Nutrition, Profile & Progress**    |   **163**    | Timeline 4 bữa ăn, log bữa ăn, công thức nấu, biểu đồ tiến độ (BMI, Lean/Fat mass, Heatmap, Before/After), hồ sơ & chấn thương                |
|  5  | **Platform, SEO, i18n & Shared UI**  |   **143**    | Landing SSR EN/VI, i18n routing/audit, Lab catalog, layout primitives, 4 Playwright Public Smoke tests                                        |
|  6  | **Coaching, Roadmap & Schedule**     |   **134**    | Sinh/hủy lộ trình AI 4 tuần, xuất PDF/in lộ trình, lịch tập, onboarding, check-in                                                             |
|  7  | **Admin & Partner Portal**           |   **123**    | Thống kê hệ thống, chi phí AI model, quản lý bài tập, chiến dịch Brand Partner                                                                |

---

## 2. Sổ tay Nhanh Các Bài Test Trọng Tâm (Đủ 5 Trụ Nghiệp Vụ)

### A. Core AI Vision & Live Workout

| File test                                                                             | Nghiệp vụ / Quy tắc (`ID`)                                                    | Edge cases đã kiểm thử                                                                                                                                                           | Hậu quả nếu lỗi ở production                                                      |
| :------------------------------------------------------------------------------------ | :---------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------- |
| `tests/unit/onnx-decode.test.ts`                                                      | Giải mã tensor YOLO26n-pose (`AI-POSE-01`)                                    | Ngưỡng confidence `>= 0.25`, trích xuất đủ 17 COCO keypoints, mảng rỗng khi dưới ngưỡng, chuẩn hóa CHW ImageNet                                                                  | Khung xương lệch hoặc crash Web Worker khi nhận ảnh thực tế                       |
| `tests/unit/one-euro-filter.test.ts`                                                  | Bộ lọc hậu xử lý `PoseFilter` live trong `inference.worker.ts` (`AI-POSE-02`) | Khử rung tần số cao khi đứng yên, phản ứng độ trễ thấp khi di chuyển nhanh, bỏ qua khớp confidence thấp                                                                          | Khung xương giật liên tục gây sai góc khớp và đếm nhầm rep                        |
| `tests/unit/pose-metrics.test.ts`                                                     | Góc khớp 3 điểm, ROM & máy trạng thái 5 bước (`BR-CC-01`)                     | Đếm rep đạt `>= 70%` ROM, không đếm khi quay đầu sớm, chống đếm đúp do rung quanh ngưỡng                                                                                         | Người tập bị đếm thiếu hoặc cộng khống số rep                                     |
| `tests/unit/formula-engine.test.ts`                                                   | Trình thông dịch AST công thức 12 bài tập (`AI-RULE-01`)                      | `best_conf` khớp đối xứng, `midpoint` fallback khi bị che mắt cá, **sandbox chặn prototype access & đệ quy sâu**                                                                 | Lỗi công thức JSON hoặc lỗ hổng thực thi biểu thức không an toàn                  |
| `tests/unit/edge-referee.test.ts`                                                     | Trọng tài biên v2 (`AI-RULE-02`)                                              | Squat depth (`ERR_INCORRECT_DEPTH`) & forward lean, Plank tạm dừng khi võng lưng, Push-up chặn vung tay giả (`required_rep_travel`), kháng nhiễu 1–3 frame, chuyển ngữ `vi ↔ en` | Bắt lỗi sai, đếm rep gian lận hoặc nhắc giọng nói sai ngôn ngữ                    |
| `tests/unit/target-tracker.test.ts`                                                   | Dual-track Re-ID (`AI-REID-01`)                                               | Khóa người tập lớn nhất, phớt lờ người lạ đi ngang, khôi phục ID bằng Cosine Similarity trong 45 frame, reset sau 45 frame vắng mặt                                              | Khi tập ở phòng gym đông người, AI nhảy sang đếm rep của người khác               |
| `tests/unit/session-guards.test.ts` & `tests/component/workout-summary-flow.test.tsx` | An toàn phiên tập (`BR-WL-01`, `BR-CC-02`)                                    | Cảnh báo thời lượng `90/180/240` phút, hỏi hủy phiên rỗng, gắn cờ `unverified` nếu `< 50%` frame theo dõi được, báo Error sạch nếu mất dữ liệu tóm tắt                           | Lưu buổi tập rác, đánh dấu sai độ tin cậy camera hoặc hiển thị tổng khối lượng ảo |

### B. Đăng nhập, OAuth & Bảo mật Phiên

| File test                                                                        | Nghiệp vụ / Quy tắc (`ID`)                                  | Edge cases đã kiểm thử                                                                                                                                   | Hậu quả nếu lỗi ở production                                                |
| :------------------------------------------------------------------------------- | :---------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------- |
| `tests/component/auth-panel.test.tsx` & `tests/component/login-actions.test.tsx` | UI Đăng nhập, OTP & OAuth (`AUTH-UI-01`, `AUTH-OAUTH-01`)   | Chuyển Login ↔ Register ↔ OTP SĐT, mở popup Google/Facebook và fallback `window.location.assign` khi trình duyệt chặn popup                              | Người dùng mobile/Safari bị kẹt không đăng nhập được bằng Google/Facebook   |
| `tests/unit/auth/forgot-password-flow.test.ts`                                   | Quên mật khẩu & chống dò tài khoản (`SEC-AUTH-02`)          | Validate định danh, chuyển bước OTP ngay cả khi backend báo lỗi (**anti-enumeration**)                                                                   | Kẻ tấn công dò được danh sách email/SĐT đã đăng ký                          |
| `tests/unit/rpc-single-flight-refresh.test.ts`                                   | Single-Flight 401 Refresh trên BFF `/rpc` (`SEC-AUTH-01`)   | Nhiều request đồng thời gặp `401` gộp thành **1 lần gọi `refreshToken` duy nhất** rồi retry; xóa cookie sạch nếu refresh thất bại                        | Race condition thu hồi refresh token khiến user bị văng đăng xuất hàng loạt |
| `tests/unit/proxy-auto-refresh.test.ts` & `tests/unit/security-headers.test.ts`  | Edge Proxy & Security Headers (`SEC-AUTH-03`, `SEC-HDR-01`) | Allowlist công khai (`/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/lab`, `/guides`), chặn private routes về `/login`, kiểm tra security headers toàn cục | Chặn nhầm Googlebot/AI crawlers hoặc lộ route riêng tư                      |

### C. Biểu đồ Tiến độ, Lộ trình AI & Xuất PDF / Tài liệu

| File test                                                                                   | Nghiệp vụ / Quy tắc (`ID`)                                       | Edge cases đã kiểm thử                                                                                                                   | Hậu quả nếu lỗi ở production                                |
| :------------------------------------------------------------------------------------------ | :--------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------- |
| `tests/features/progress/progress-aggregator.test.ts`                                       | Tổng hợp chỉ số cơ thể (`UX-PROG-01`, `SEC-XSS-01`)              | Tính BMI & phân loại, Lean/Fat mass, sắp xếp theo thời gian, **chặn URL ảnh `javascript:` / `data:`**                                    | Sai chỉ số cơ thể hoặc lỗ hổng XSS qua ảnh tiến độ          |
| `tests/features/progress/progress-components.test.tsx`                                      | Tương tác biểu đồ tiến độ (`UX-PROG-02`)                         | Body Silhouette, đổi tab biểu đồ Weight ↔ Body Fat, Before/After Slider (rỗng / 1 ảnh / 2 ảnh), click từng ngày trên Consistency Heatmap | Biểu đồ vỡ khi thiếu dữ liệu hoặc không tương tác được      |
| `tests/features/progress/get-progress-dashboard-data.test.ts` & `training-insights.test.ts` | Nạp dữ liệu dashboard & volume tuần (`UX-PROG-03`)               | Redirect `/login` khi chưa đăng nhập, báo `unavailable` khi RPC lỗi (không hiện số `0` giả), hạ ngưỡng volume cho người mới              | Hiển thị số `0` gây hiểu nhầm mất dữ liệu lịch sử tập luyện |
| `tests/features/roadmap/print-plan.test.ts` & `tests/unit/lab-catalog.test.ts`              | Xuất PDF/In lộ trình & Tài liệu Lab (`SEC-XSS-02`, `SEO-LAB-01`) | **Escape HTML chống XSS** trong tên buổi tập, `break-inside: avoid` chống cắt trang PDF, định dạng EN/VI, đủ 12 bài Lab & 5 bài Guides   | Tiêm `<script>` khi xuất bản in hoặc thiếu schema tài liệu  |

### D. Dinh dưỡng (Nutrition & Meal Planning)

| File test                                                                                                              | Nghiệp vụ / Quy tắc (`ID`)                                      | Edge cases đã kiểm thử                                                                                                                          | Hậu quả nếu lỗi ở production                                    |
| :--------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------- |
| `tests/component/meal-timeline.test.tsx` & `log-meal-form.test.tsx`                                                    | Timeline 4 bữa ăn & Form log món (`UX-NUTRI-01`, `UX-NUTRI-02`) | Đủ 4 khung giờ (Breakfast/Lunch/Dinner/Snack), bữa chưa log hiển thị trạng thái chưa ghi nhận thay vì `0 kcal` giả, mở/đóng & validate form log | Sai tổng calo ngày hoặc gây hiểu nhầm người dùng đã ăn `0 kcal` |
| `tests/component/meal-detail-view.test.tsx` & `tests/unit/meal-detail-mapper.test.ts`                                  | Chi tiết bữa ăn & chuẩn hóa enum                                | Hiển thị công thức nấu, trả `null` khi gặp tier/enum lạ từ Proto thay vì đoán bừa                                                               | Crash UI khi backend mở rộng enum dinh dưỡng mới                |
| `tests/unit/nutrition-grpc-actions.test.ts`, `generate-today-menu-action.test.ts`, `aggregate-nutrition-daily.test.ts` | Server Actions & Tổng hợp ngày (`API-NUTRI-01`)                 | Tổng hợp summary + history từ gRPC `NutritionService`, giải thích rõ khi hồ sơ chưa đủ để tạo thực đơn                                          | Mất đồng bộ calo giữa client và backend gRPC                    |

### E. Chia sẻ Bài viết, Cộng đồng & Thách đấu 1v1

| File test                                                                                                            | Nghiệp vụ / Quy tắc (`ID`)                                               | Edge cases đã kiểm thử                                                                                                               | Hậu quả nếu lỗi ở production                                      |
| :------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------- |
| `tests/component/workout/share-workout-modal.test.tsx` & `tests/unit/social/social-workout-sharing.test.ts`          | Chia sẻ buổi tập & thưởng `+5 FitCoins` (`UX-SOCIAL-01`, `UX-SOCIAL-02`) | Chặn share khi chưa đăng nhập, hiển thị `+5 FitCoins` khi chưa nhận trong ngày UTC và ẩn thông báo thưởng sau khi đã nhận            | Lạm phát FitCoins hoặc lỗi xác thực khi chia sẻ                   |
| `tests/component/social/public-profile-share.test.tsx` & `community-view.test.tsx` & `thread-comments-flow.test.tsx` | Cộng đồng, tìm kiếm & chia sẻ hồ sơ (`UX-SOCIAL-03`)                     | Web Share API + fallback copy URL, chuyển tab feed/Following, trạng thái rỗng/lỗi khi tìm kiếm, điều hướng bình luận & link mời Solo | Đứt luồng chia sẻ trên trình duyệt desktop không hỗ trợ Web Share |
| `tests/component/duel-arena.test.tsx` & `solo-duel-submission.test.tsx` & `leaderboard-view.test.tsx`                | Đấu 1v1 & Bảng xếp hạng (`UX-DUEL-01`, `UX-DUEL-02`)                     | Chế độ Spectating chờ đối thủ, chỉ khóa điểm sau khi trọng tài xác nhận, cho phép retry nếu gửi lỗi, đổi tab All-time/Weekly League  | Mất điểm trận đấu khi rớt mạng lúc nộp kết quả                    |

---

## 3. Cách Chạy & Tái Lập Báo Cáo Allure

```bash
# Chạy kiểm thử mặc định (CI / dev — không bật Allure, không sinh allure-results/)
pnpm test

# Chạy Vitest thuần Web (loại trừ tests/mobile/**) với Allure + tóm tắt V8 Coverage
pnpm test:allure -- --with-coverage

# Chạy kết hợp Vitest Web + Playwright Public Smoke (cần server local đang chạy, ví dụ standalone port 3100)
PLAYWRIGHT_BASE_URL=http://localhost:3100 PLAYWRIGHT_NO_WEBSERVER=1 pnpm test:allure -- --with-coverage --with-smoke

# Xuất đồng thời 2 bản HTML single-file (Awesome + Classic) kèm lịch sử Trend
pnpm report:allure
```

Đầu ra local (gitignored, mở trực tiếp bằng trình duyệt không cần HTTP server):

- **Allure Awesome (hiện đại, nhóm `Epic → Feature → Story`):** `reports/allure-report/index.html`
- **Allure Classic (giao diện cổ điển Overview/Behaviors/Suites/Graphs/Timeline):** `reports/allure-classic/index.html`
- **Lịch sử Trend:** `reports/allure-history.jsonl`

---

## 4. Giới Hạn Phạm Vi Kiểm Thử (Minh Bạch)

1. **1 file benchmark video cục bộ bị skip (`tests/integration/benchmark-12-exercises-e2e.test.ts`):** Yêu cầu tập tin video `.mp4` dung lượng lớn trong `public/test-videos/` (không commit lên GitHub).
2. **8 file E2E full-stack trong `tests/e2e/`** (`workout-ad-hoc-and-plan`, `notification-flow`, `profile-and-regenerate-flow`, `core-flow`, `exercise-start`, `live-workout-layout`, `solo-invite`, `admin-training-stats`) đã được nối sẵn `allure-playwright` trong `playwright.config.ts`, nhưng yêu cầu chạy đồng thời backend Go gRPC (`gym-companion`) và PostgreSQL test container nên không nằm trong lượt chạy standalone frontend này.
3. Một số màn hình wrapper mỏng (`print-plan.test.ts`, `notifications-view.test.tsx`) hiện có 1 test tập trung vào quy tắc an toàn/trạng thái rỗng chính; phần logic nghiệp vụ chi tiết được phủ ở các file action/mapper/sub-component tương ứng.
