# FITAI Frontend

Next.js frontend theo feature boundary tại `src/`; ứng dụng Android React Native + Expo đang được phát triển riêng tại `apps/mobile/` trong cùng pnpm workspace.

## Chạy local

```bash
pnpm install
pnpm dev
```

Các kiểm tra nền tảng:

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm exec vitest run --coverage
pnpm build
```

## Test & Coverage

- Chạy báo cáo coverage: `pnpm exec vitest run --coverage` (cấu hình trong `vitest.config.mts`, loại trừ protobuf gen, web workers và server adapters).
- Snapshot coverage hiện tại: **62.98% Lines** | **61.96% Statements** | **56.76% Functions** | **58.71% Branches**.

## Cấu trúc

```text
src/
  app/                    # route, layout, Server Component composition
  features/               # domain/application/components/validation theo feature
  shared/
    api/                  # ConnectRPC transport + Proto generated client
    design-system/        # semantic tokens và contract giao diện
    http/                 # hạ tầng HTTP dùng chung
    lib/                  # utility thuần
    observability/        # tracing/logging
    ui/                   # primitive/component dùng chung, không chứa business rule
  types/
tests/
```

Mobile dùng lại các hợp đồng Protobuf tại `src/shared/api/gen/` và logic TypeScript thuần phù hợp; UI, đăng nhập thiết bị và camera có adapter riêng. Phạm vi đầy đủ và tiêu chí nghiệm thu ở [docs/MOBILE_ACCEPTANCE.md](docs/MOBILE_ACCEPTANCE.md).

## Kiểm thử & Báo cáo chất lượng

### 1. Code Coverage (Vitest V8)

Lệnh sinh báo cáo HTML, LCOV (dùng nạp vào SonarQube / SonarCloud) và JSON summary (giới hạn `--maxWorkers=4` tránh nghẽn worker pool trên Windows):

```bash
pnpm vitest run --maxWorkers=4 --testTimeout=20000 --coverage --coverage.reporter=text --coverage.reporter=lcov --coverage.reporter=html --coverage.reporter=json-summary
```

Đầu ra lưu tại thư mục `coverage/` (đã nằm trong `.gitignore`):

- `coverage/index.html` — giao diện xem độ phủ theo từng file/dòng.
- `coverage/lcov.info` — file coverage chuẩn LCOV để nạp cho SonarQube / SonarCloud.
- `coverage/coverage-summary.json` — dữ liệu tổng hợp theo module.

#### Kết quả đo thực tế (05/12/2026)

- **Tổng kết test:** `239/240` file pass (`1` file skipped: `tests/integration/benchmark-12-exercises-e2e.test.ts` yêu cầu bộ dataset video local), **`1,630 / 1,630` test case pass (100%)**.
- **Phạm vi đo:** Loại trừ file Protobuf sinh tự động (`src/shared/api/gen/**`), Web Worker, adapter camera/audio/AI engine thuần trình duyệt và server-only infrastructure theo [vitest.config.mts](vitest.config.mts).

| Phạm vi                                 | Số file |           Lines            | Statements | Branches | Functions |
| :-------------------------------------- | :-----: | :------------------------: | :--------: | :------: | :-------: |
| **Toàn bộ workspace (`src/` + mobile)** |   540   | **62.90%** (11,178/17,769) |   61.94%   |  58.99%  |  57.32%   |
| **Web (`src/`)**                        |   485   | **59.46%** (9,225/15,514)  |   58.58%   |  55.41%  |  53.06%   |
| **Mobile (`apps/mobile/src/`)**         |   55    |  **86.61%** (1,953/2,255)  |   83.73%   |  80.84%  |  77.78%   |

#### Độ phủ theo nhóm module lõi trên Web (`src/`)

| Module                                | Vai trò                                                | Số file |          Lines           | Statements | Branches | Functions |
| :------------------------------------ | :----------------------------------------------------- | :-----: | :----------------------: | :--------: | :------: | :-------: |
| `src/shared/training`                 | Logic tính tải tập & chuẩn hóa bài tập                 |    2    |   **100.00%** (48/48)    |  100.00%   |  89.66%  |  100.00%  |
| `src/features/check-in`               | Luồng điểm danh & streak                               |    4    |    **98.70%** (76/77)    |   98.72%   |  96.08%  |  100.00%  |
| `src/features/workout-stats`          | Thống kê chỉ số buổi tập                               |    3    |    **97.30%** (36/37)    |   97.30%   |  83.87%  |  100.00%  |
| `src/shared/calendar`                 | Tiện ích lịch tập & múi giờ                            |    1    |    **95.24%** (80/84)    |   95.29%   |  79.63%  |  100.00%  |
| `src/shared/motion`                   | Lõi AI cơ sinh học (Formula Rule Engine, Edge Referee) |    7    | **88.10%** (1,029/1,168) |   87.65%   |  75.06%  |  95.33%   |
| `src/shared/routing` & `src/proxy.ts` | Điều hướng subdomain & auto-refresh auth proxy         |    2    |   **86.00%** (86/100)    |   85.58%   |  90.18%  |  100.00%  |
| `src/features/landing`                | Trang giới thiệu & điều hướng đầu vào                  |    9    |   **85.44%** (88/103)    |   82.73%   |  59.57%  |  63.89%   |
| `src/features/leaderboard`            | Bảng xếp hạng & mapper                                 |    8    |    **83.53%** (71/85)    |   82.56%   |  82.43%  |  71.43%   |
| `src/features/partner`                | Cổng đối tác & kiểm duyệt quảng bá                     |    7    |   **81.03%** (188/232)   |   80.91%   |  67.07%  |  88.46%   |
| `src/features/onboarding`             | Khảo sát thể trạng & validation Zod                    |    8    |   **79.76%** (394/494)   |   79.42%   |  70.92%  |  73.55%   |
| `src/shared/roadmap`                  | Mapper lộ trình 4 tuần & xuất bản in                   |    4    |   **78.40%** (167/213)   |   78.03%   |  49.60%  |  71.74%   |
| `src/features/progress`               | Tổng hợp tiến trình tập luyện & cơ thể                 |   13    |   **76.94%** (397/516)   |   75.64%   |  63.32%  |  69.77%   |
| `src/shared/api`                      | ConnectRPC transport & single-flight token refresh     |    4    |   **76.07%** (124/163)   |   76.47%   |  72.91%  |  70.73%   |
| `src/shared/ui`                       | Thư viện UI primitive & biểu đồ dùng chung             |   39    |  **69.85%** (769/1,101)  |   67.37%   |  58.07%  |  67.60%   |
| `src/features/solo-match`             | Thách đấu 1v1, matchmaking & kết quả                   |   39    | **66.88%** (1,456/2,177) |   65.09%   |  62.59%  |  65.48%   |
| `src/features/gamification`           | Huy hiệu, thưởng & chia sẻ thành tích                  |   11    |   **65.14%** (71/109)    |   64.04%   |  47.20%  |  63.41%   |
| `src/features/auth`                   | Đăng nhập, OTP, quên mật khẩu                          |   17    |   **59.39%** (370/623)   |   58.83%   |  49.41%  |  53.60%   |
| `src/features/nutrition`              | Nhật ký dinh dưỡng & bữa ăn                            |   12    |   **58.44%** (142/243)   |   57.47%   |  48.18%  |  58.75%   |
| `src/features/admin`                  | Quản trị người dùng, ví FitCoins, bài tập              |   48    |  **58.00%** (863/1,488)  |   57.48%   |  55.02%  |  53.98%   |

**Ghi chú cải thiện:** Các vùng độ phủ thấp trên Web tập trung ở lớp page composition Next.js (`src/app`: 17.31%) và các view ít logic thuần (`src/features/roadmap`: 18.73%, `src/features/exercise`: 24.86%, `src/features/notification`: 29.48%) — phù hợp phủ thêm bằng E2E Playwright.

### 2. Google Lighthouse (Production Audit)

Đo trực tiếp trên môi trường production (`https://fitai.chien204.id.vn`) bằng **Lighthouse v13.7.0** trên Chrome headless sạch (không đo trên `next dev`).

```bash
# Desktop
pnpm dlx lighthouse https://fitai.chien204.id.vn/ --preset=desktop --output=html --output=json --output-path=reports/lighthouse/home-landing-desktop --chrome-flags="--headless=new --no-sandbox" --quiet

# Mobile (mặc định của Lighthouse)
pnpm dlx lighthouse https://fitai.chien204.id.vn/ --output=html --output=json --output-path=reports/lighthouse/home-landing-mobile --chrome-flags="--headless=new --no-sandbox" --quiet
```

Báo cáo chi tiết (`*.report.html` và `*.report.json`) lưu tại `reports/lighthouse/` (đã nằm trong `.gitignore`).

#### Kết quả đo thực tế (05/12/2026)

| Route         | Thiết bị | Performance | Accessibility | Best Practices |   SEO   |  FCP  |  LCP  |  TBT   | CLS | Speed Index |   TTFB   |
| :------------ | :------- | :---------: | :-----------: | :------------: | :-----: | :---: | :---: | :----: | :-: | :---------: | :------: |
| `/` (Landing) | Desktop  |   **88**    |    **96**     |    **100**     | **100** | 1.1 s | 1.1 s |  0 ms  |  0  |    3.2 s    |  40 ms   |
| `/` (Landing) | Mobile   |   **99**    |    **96**     |    **100**     | **100** | 1.3 s | 1.3 s | 40 ms  |  0  |    3.0 s    | 1,000 ms |
| `/guides`     | Desktop  |   **100**   |    **95**     |    **100**     | **100** | 0.4 s | 0.4 s |  0 ms  |  0  |    0.6 s    |  70 ms   |
| `/guides`     | Mobile   |   **99**    |    **95**     |    **100**     | **100** | 1.1 s | 1.1 s | 110 ms |  0  |    1.3 s    |  260 ms  |
| `/lab`        | Desktop  |   **100**   |    **96**     |    **100**     | **100** | 0.4 s | 0.4 s |  0 ms  |  0  |    0.5 s    |  40 ms   |
| `/lab`        | Mobile   |   **100**   |    **96**     |    **100**     | **100** | 1.3 s | 1.3 s | 60 ms  |  0  |    1.4 s    |  260 ms  |
| `/login`      | Desktop  |   **100**   |    **100**    |    **100**     | **100** | 0.4 s | 0.4 s |  0 ms  |  0  |    0.6 s    |  50 ms   |
| `/login`      | Mobile   |   **100**   |    **100**    |    **100**     | **100** | 1.2 s | 1.2 s | 70 ms  |  0  |    1.2 s    |  60 ms   |

**Điểm mạnh & hạng mục cần tối ưu rút ra từ audit:**

- **Điểm mạnh:** Cả 4 route đạt **100 Best Practices**, **100 SEO**, **CLS = 0** và **TBT <= 110 ms** trên cả Desktop lẫn Mobile; `/login` đạt tuyệt đối `100/100/100/100` trên cả hai thiết bị.
- **Độ tương phản màu (`color-contrast`):** `/`, `/guides`, `/lab` đạt Accessibility `95–96` do một số nhãn phụ chưa đủ tỷ lệ tương phản WCAG AA.
- **Trang chủ `/`:** Desktop Speed Index đạt `3.2 s` (Performance `88`) và Mobile cold TTFB đạt `1,000 ms` — sau khi tách ranh giới `<Suspense>` trên hero ở PR #148, điểm đã được xác thực độc lập trên server Google PageSpeed Insights bên dưới.

#### Xác thực độc lập trên Google PageSpeed Insights (06/12/2026 — sau PR #148)

Link báo cáo công khai do server Google đo (`Lighthouse 13.6.0`, `HeadlessChromium 157.0.8103.78`): [pagespeed.web.dev — fitai.chien204.id.vn](https://pagespeed.web.dev/analysis/https-fitai-chien204-id-vn/zijaobddi8ofoeqgyjoo99)

| Thiết bị (Google Server)   | Performance | Accessibility | Best Practices |   SEO   | Agentic Browsing |  FCP  |  LCP  |  TBT  | CLS | Speed Index |
| :------------------------- | :---------: | :-----------: | :------------: | :-----: | :--------------: | :---: | :---: | :---: | :-: | :---------: |
| **Emulated Desktop**       |   **100**   |    **96**     |    **100**     | **100** |     **3/4**      | 0.3 s | 0.3 s | 0 ms  |  0  |    0.9 s    |
| **Moto G Power (Slow 4G)** |   **100**   |    **96**     |    **100**     | **100** |     **3/4**      | 1.2 s | 1.2 s | 20 ms |  0  |    1.9 s    |

- **Điểm nổi bật:** Chính server Google xác nhận **PASS `llms.txt follows recommendations`** (cùng Accessibility tree & `CLS = 0`) dưới nhóm audit mới **Agentic Browsing**.
- **Ghi nhận minh bạch (Hạn chế & Hướng tối ưu):**
  - _Chrome User Experience Report (CrUX):_ `No Data` — hoàn toàn bình thường do domain đồ án mới chưa đủ lưu lượng Chrome công khai 28 ngày (số liệu trên là Lab Data chuẩn hóa của Google).
  - _Accessibility `96`:_ Còn 3 nhãn phụ dùng `text-neutral-400` trên nền sáng chưa đủ tương phản WCAG AA (`VS`, `21d`, `35m session`).
  - _Agentic Browsing `3/4`:_ Chưa bổ sung file manifest `/.well-known/ard.json`.
  - _Tối ưu payload (unscored):_ 2 ảnh minh họa check-in (`before-checkin.jpg`, `after-checkin.jpg`, tổng `~1.43 MiB`) có thể chuyển WebP/AVIF để tiết kiệm `~1.37 MiB`.

### 3. SEO / AEO / GEO Infrastructure Benchmark

Kiểm tra tự động qua [scripts/seo-geo-aeo-benchmark.mjs](scripts/seo-geo-aeo-benchmark.mjs) (crawl thực tế `22` URL từ `/sitemap.xml` bằng `User-Agent: Googlebot/2.1`, parse JSON-LD và kiểm tra hạ tầng AI crawler):

```bash
pnpm audit:seo -- --skip-psi
```

#### Kết quả đo thực tế (05/12/2026)

| Trụ cột                     | Trước sửa `<h1>` trên production | Sau sửa (xác minh trên standalone production build) | Hạng mục đã kiểm chứng                                                                                                                                                                                      |
| :-------------------------- | :------------------------------: | :-------------------------------------------------: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SEO Technical Readiness** |           91% (10/11)            |                  **100%** (11/11)                   | `22/22` URL trả HTTP 200 với đúng `1` thẻ `<h1>`, `robots.txt`, `sitemap.xml`, `feed.xml`, IndexNow, `opengraph-image`, canonical, SSR word count >= 80.                                                    |
| **AEO Schema Readiness**    |            80% (4/5)             |                   **100%** (5/5)                    | JSON-LD hợp lệ: `WebSite` + `SoftwareApplication` + `FAQPage` (`/`), `HowTo` + `FAQPage` (12 bài `/lab/*`), `TechArticle` + `FAQPage` (5 bài `/guides/*`), `DefinedTermSet` (`/lab/glossary`).              |
| **GEO Infra Readiness**     |            100% (4/4)            |                   **100%** (4/4)                    | `robots.txt` mở cho đủ `6/6` crawler (`Googlebot`, `Bingbot`, `Google-Extended`, `OAI-SearchBot`, `PerplexityBot`, `Claude-SearchBot`), `/llms.txt`, `/llms-full.txt`, `/knowledge.json` (`>= 12` bài tập). |

**Giới hạn phạm vi đo (Limitations):** Các chỉ số trên đánh giá **mức độ sẵn sàng hạ tầng (Infrastructure & Schema Readiness)** chứ chưa đo tỷ lệ trích dẫn thực tế của AI trên Google Search (_Live AI Citation / Brand Mention Rate_), do phần benchmark Google Search Grounding yêu cầu quota trả phí của Gemini API và thời gian tích lũy index thực tế của domain.

### 4. Chất lượng & Bảo mật mã nguồn (SonarQube Community Build)

Cấu hình quét tĩnh (SAST + Code Quality + LCOV Coverage) được định nghĩa tại [sonar-project.properties](sonar-project.properties), loại trừ file Protobuf sinh tự động (`src/shared/api/gen/**`) và nạp trực tiếp `coverage/lcov.info` từ Vitest V8.

Cách chạy local bằng Docker hoặc SonarQube Community Build + SonarScanner CLI:

```bash
# 1. Sinh coverage/lcov.info
pnpm vitest run --maxWorkers=4 --testTimeout=20000 --coverage --coverage.reporter=lcov

# 2. Chạy SonarScanner tới server SonarQube local (mặc định http://127.0.0.1:9000)
sonar-scanner -Dsonar.host.url=http://127.0.0.1:9000 -Dsonar.token=<YOUR_TOKEN> -Dsonar.qualitygate.wait=true
```

#### Kết quả quét thực tế (06/12/2026 — SonarQube Community Build `26.12.0.136340`, SonarScanner `8.5.0`)

Quét toàn bộ `568` file nguồn (`84,487` NCLOC sau loại trừ file generated) kèm `coverage/lcov.info`:

| Chỉ số SonarQube                |            Ban đầu (`eb09fbb`)            |   Sau xử lý đợt 1 (BLOCKER/HIGH)   |    Sau xử lý đợt 2 (**0 Bugs**)    | Ghi chú                                             |
| :------------------------------ | :---------------------------------------: | :--------------------------------: | :--------------------------------: | :-------------------------------------------------- |
| **BLOCKER / HIGH issues**       |           6 (1 Blocker, 5 High)           |               **0**                |               **0**                | Triệt tiêu 100% lỗi mức Blocker & High              |
| **Bugs (Standard Reliability)** |                20 (**D**)                 |             14 (**C**)             |            **0 (`A`)**             | Triệt tiêu 100% lỗi Bug chuẩn SonarQube (**D → A**) |
| **Security (OWASP/CWE)**        |      **A** (`0` Vulns, `0` Hotspots)      |  **A** (`0` Vulns, `0` Hotspots)   |  **A** (`0` Vulns, `0` Hotspots)   | Security Review Rating **A**                        |
| **Maintainability Rating**      |    **A** (`60` smells, `5h 23m` debt)     | **A** (`57` smells, `4h 33m` debt) | **A** (`41` smells, `2h 43m` debt) | Debt ratio `0.0%`, giảm `-2h 40m` nợ kỹ thuật       |
| **MQR Reliability issues**      |                79 (**D**)                 |             71 (**C**)             |     **41** (`0` Blocker/High)      | Còn lại là cảnh báo JSX a11y/style mức `MEDIUM`     |
| **Duplicated Lines Density**    |          **2.3%** (`2,147` dòng)          |              **2.3%**              |      **2.3%** (`2,151` dòng)       | Dưới ngưỡng chuẩn `3.0%` (`new_violations = 0`)     |
| **Coverage (từ `lcov.info`)**   | **58.5%** (`61.0%` Line / `55.4%` Branch) |             **58.5%**              |             **58.5%**              | Khớp độ phủ Vitest V8 trên Web `src/`               |

**Các hạng mục thực tế đã khắc phục từ kết quả quét (19 file):**

- **4 lỗi Reliability High (`typescript:S2871`):** Bổ sung comparator `(a, b) => a.localeCompare(b)` cho `.sort()` / `.toSorted()` tại `workout-stats.mapper.ts`, `model-usage-view.tsx`, `wheel-time-picker.tsx`.
- **1 lỗi Reliability + Maintainability High (`typescript:S7727`):** Thay `rawOptions.map(toChoice)` thành callback tường minh `(option, index) => toChoice(option, index)` tại `meal-detail.mapper.ts`.
- **1 lỗi Maintainability Blocker (`typescript:S2699`):** Bổ sung assertion xác minh timer được hủy sau `unmount()` trong `tests/unit/auth/otp-countdown.test.ts`.
- **4 cảnh báo ReDoS super-linear backtracking (`typescript:S8786`):** Thay regex backtracking bằng xử lý tuyến tính `O(n)` tại `wt-config/route.ts`, `site-config.ts`, `asset-url.ts` và `audio-cues.ts`.
- **1 lỗi điều kiện trùng nhánh (`typescript:S3923`):** Đơn giản hóa biểu thức ternary trả cùng class `"sm:grid-cols-3"` tại `user-filters.tsx`.
- **3 lỗi xử lý Promise `video.play()` (`typescript:S4822`, `typescript:S6544`):** Chuẩn hóa sang `void Promise.resolve(video.play()).catch(() => {})` tại `camera-stage.tsx` và `exercise-media.tsx`.
- **9 floating promises (`typescript:S9383`):** Thêm `void` / `.catch(() => {})` tường minh cho `invalidateQueries`, `navigator.clipboard.writeText`, và `loadMore` tại 6 component admin/social.
- **2 lỗi thứ tự `@import` CSS (`css:S8778`):** Đưa `@source "../**";` xuống sau toàn bộ khai báo `@import` trong `src/app/globals.css`.

**Tồn đọng còn lại (minh bạch):** Toàn bộ **0 Bugs**, **0 Vulnerabilities**, **0 Security Hotspots**, **0 BLOCKER/HIGH**. Riêng chế độ MQR còn `41` cảnh báo `MEDIUM` thuộc nhóm JSX accessibility/style (`S6853` form label association, `S6848` interactive backdrop, `S7773` `Number.parseInt`) — không có lỗi logic/runtime; và điều kiện `new_coverage >= 80%` của Quality Gate mặc định `Sonar way` phản ánh các file UI mới được i18n hóa (thuộc phạm vi phủ E2E thay vì unit test jsdom).

### 5. Báo cáo Kiểm thử Trực quan (Allure Report 3 — Thuần Web)

Hệ thống kiểm thử được tích hợp **Allure Report 3** (`allure@3.33.0`, `allure-vitest@3.16.0`, `allure-playwright@3.16.0`) theo chế độ opt-in (`ALLURE=1`) để không làm chậm CI mặc định. Phạm vi Allure được lọc **thuần Web (`fitai-web`, loại trừ `tests/mobile/**`)**, tự động gắn nhãn vào **7 Epic nghiệp vụ**, **3 tầng kiểm thử**, **3 mức Severity** tại [tests/support/allure-taxonomy.ts](tests/support/allure-taxonomy.ts), kèm sổ tay chi tiết tại [tests/ALLURE_TEST_PLAN.md](tests/ALLURE_TEST_PLAN.md).

```bash
# Chạy Vitest thuần Web với Allure + tóm tắt Vitest V8 Coverage trong bảng Environment
pnpm test:allure -- --with-coverage

# Chạy kèm Playwright Public Smoke (chụp ảnh màn hình Desktop Chromium)
PLAYWRIGHT_BASE_URL=http://localhost:3100 PLAYWRIGHT_NO_WEBSERVER=1 pnpm test:allure -- --with-coverage --with-smoke

# Xuất HTML single-file (Awesome + Classic) kèm lịch sử Trend
pnpm report:allure
```

#### Kết quả tổng hợp thực đo (06/12/2026 — 2 lượt chạy thuần Web có Trend history)

- **Tổng số kết quả trong Allure:** **`1,384` passed (`100%`)**, `0` failed, `0` broken (gồm `1,380` Vitest Web + `4` Playwright Desktop Web Smoke kèm **5 ảnh chụp màn hình PNG thật**).
- **Theo tầng kiểm thử:** `unit` (`930`) · `component` (`450`) · `e2e` public smoke (`4`).
- **Theo mức độ (`Severity`):** `blocker` (`94`) · `critical` (`653`) · `normal` (`637`).
- **Tóm tắt V8 Coverage Web `src/` gắn trong `Environment`:** `63.01%` Lines (`9,855/15,640`) · `57.42%` Branches (`8,031/13,985`) · `55.44%` Functions (`2,062/3,719`) · `62.09%` Statements (`10,291/16,574`). _(Chi tiết phủ từng dòng code xem tại `coverage/index.html` hoặc SonarQube.)_

| Epic Web (Allure Behaviors)          | Số test case | Phạm vi chính                                                                                                                             |
| :----------------------------------- | :----------: | :---------------------------------------------------------------------------------------------------------------------------------------- |
| **Core AI Vision & Live Workout**    |   **400**    | ONNX YOLO26n decode, One-Euro filter, Pose metrics (`BR-CC-01`), Formula AST, EdgeReferee v2, Re-ID, Live guards (`BR-WL-01`, `BR-CC-02`) |
| **Social, Challenge & Gamification** |   **228**    | Đấu 1v1 (Solo/Duel), chia sẻ buổi tập & thưởng FitCoins, cộng đồng, bình luận, bảng xếp hạng, thông báo                                   |
| **Auth, Security & Transport**       |   **193**    | Đăng nhập/OAuth/OTP, quên mật khẩu chống enumeration, BFF `/rpc` single-flight refresh, Edge proxy, security headers, WebTransport        |
| **Nutrition, Profile & Progress**    |   **163**    | Timeline 4 bữa ăn, log bữa ăn, biểu đồ tiến độ (BMI, Lean/Fat mass, Heatmap, Before/After), hồ sơ & chấn thương                           |
| **Platform, SEO, i18n & Shared UI**  |   **143**    | Landing SSR EN/VI, i18n routing/audit, Lab catalog, layout primitives & 4 Playwright Public Smoke tests                                   |
| **Coaching, Roadmap & Schedule**     |   **134**    | Sinh/hủy lộ trình AI, xuất PDF/in lộ trình (chống XSS & page-break), lịch tập, onboarding, check-in                                       |
| **Admin & Partner Portal**           |   **123**    | Thống kê hệ thống, chi phí AI model, quản lý bài tập, Brand Partner                                                                       |

**Giới hạn phạm vi (minh bạch):** `tests/mobile/**` được loại trừ khỏi báo cáo Allure Web để tách bạch phạm vi đồ án Frontend Web (`pnpm test` mặc định vẫn kiểm thử đầy đủ); `1` file benchmark video cục bộ (`tests/integration/benchmark-12-exercises-e2e.test.ts`) bị skip khi thiếu tập tin `.mp4` local; `8` file E2E full-stack trong `tests/e2e/` đã nối sẵn `allure-playwright` nhưng yêu cầu backend Go gRPC + PostgreSQL container nên chưa chạy ở lượt standalone frontend này. Báo cáo HTML đầu ra nằm tại `reports/allure-report/index.html` (Awesome) và `reports/allure-classic/index.html` (Classic, gitignored).

### 6. Phân tích Bundle, Tải Lazy-Load AI & Tổng hợp Bảo mật (Bundle & Security Report)

#### 6.1. Bundle Analysis & Cô lập AI Runtime (`@next/bundle-analyzer`)

Biểu đồ Treemap tương tác được xuất bằng `ANALYZE=true pnpm exec next build --webpack` tại `reports/bundle/` (`client.html`, `nodejs.html`, `edge.html`, gitignored), kết hợp đo transfer thực tế bằng Chromium trên bản standalone production build (`06/12/2026`):

| Route công khai | Số request | First-Load JS (Gzip / Raw) | CSS (Gzip) | Request AI / WASM (`/ort/`, `.onnx`) |
| :-------------- | :--------: | :------------------------: | :--------: | :----------------------------------: |
| `/login`        |     23     |  **198.2 KiB** (643 KiB)   |  44.2 KiB  |                **0**                 |
| `/` (Landing)   |     33     |  **271.8 KiB** (876 KiB)   |  49.9 KiB  |                **0**                 |
| `/guides`       |     54     |  **286.6 KiB** (920 KiB)   |  49.9 KiB  |                **0**                 |
| `/lab`          |     56     |  **286.6 KiB** (920 KiB)   |  49.9 KiB  |                **0**                 |

- **Chứng minh Code-Splitting:** Chunk lớn nhất toàn ứng dụng là `onnxruntime-web` (`815.8 KiB` parsed / `191.3 KiB` gzip) đã được tách hoàn toàn sang async chunk riêng nhờ dynamic `import("onnxruntime-web/all")` bên trong Web Worker (`src/features/workout/model/inference.worker.ts`), giúp 100% route công khai không gánh chi phí AI runtime.

#### 6.2. Chi phí tải tài nguyên AI khi vào phiên tập Live Workout (Cold vs Warm Cache)

| Tài nguyên AI (chỉ nạp khi tập AI)                           | Raw (RAM / Cache) | Nén Gzip (HTTP) | Nén Brotli (HTTP) | Chiến lược Cache                                            |
| :----------------------------------------------------------- | :---------------: | :-------------: | :---------------: | :---------------------------------------------------------- |
| `ort-wasm-simd-threaded.jsep.wasm` _(WebGPU/WebGL)_          |    `25.58 MiB`    |   `6.03 MiB`    |   **4.38 MiB**    | `Cache-Control: public, max-age=31536000, immutable`        |
| `ort-wasm-simd-threaded.wasm` _(CPU WASM fallback)_          |    `12.86 MiB`    |   `3.30 MiB`    |   **2.52 MiB**    | `Cache-Control: public, max-age=31536000, immutable`        |
| `ort.all.min.mjs` _(ONNX Runtime loader)_                    |    `792.4 KiB`    |   `186.2 KiB`   |   **170.0 KiB**   | `Cache-Control: public, max-age=31536000, immutable`        |
| `yolo26n-pose.onnx` _(hoặc `yolo11n-pose.onnx` `11.30 MiB`)_ |    `11.55 MiB`    |  **10.13 MiB**  |    `10.38 MiB`    | Browser Cache API (`cache.put` trong `inference.worker.ts`) |
| Rule + Dialogue JSON _(VD: Squat)_                           |    `14.7 KiB`     |    `3.3 KiB`    |    **3.1 KiB**    | Tải theo từng bài tập (`~15 KiB/bài`)                       |

- **Lần tập đầu tiên (Cold Cache):** Tổng lưu lượng truyền mạng ước tính **`~14.7 MiB`** (WebGPU JSEP + `yolo26n-pose`) hoặc **`~12.8 MiB`** (CPU WASM fallback); riêng file WASM `25.58 MiB` giảm **83%** nhờ nén Brotli.
- **Từ buổi tập thứ 2 trở đi (Warm Cache):** **`~0 KB`** tải mạng cho cả WASM runtime lẫn model `.onnx` (đọc trực tiếp từ HTTP immutable cache và Browser Cache API).

#### 6.3. Tổng hợp Đánh giá Bảo mật (SAST + Headers + App Tests + SCA)

| Lớp bảo mật                  | Công cụ / Bằng chứng                                                | Kết quả thực đo                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| :--------------------------- | :------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **SAST (Mã nguồn ứng dụng)** | SonarQube Community Build `26.12` (OWASP/CWE)                       | **Rating A** — `0` Vulnerabilities, `0` Security Hotspots (`568` file / `84,487` NCLOC)                                                                                                                                                                                                                                                                                                                                                                       |
| **HTTP Security Headers**    | `next.config.ts` + `tests/unit/security-headers.test.ts`            | Bật toàn cục `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()`                                                                                                                                                                                                                                                               |
| **Bảo mật luồng nghiệp vụ**  | Allure Epic `Auth, Security & Transport` (`193` tests) + Core tests | Đã kiểm thử Single-flight 401 refresh, Anti-enumeration quên mật khẩu, AST sandbox chặn prototype pollution (`formula-engine.test.ts`), chống XSS xuất PDF lộ trình & URL ảnh tiến độ                                                                                                                                                                                                                                                                         |
| **SCA (Thư viện bên thứ 3)** | `pnpm audit --prod` (lọc riêng nhánh Web `fitai-web`)               | Ghi nhận `19` cảnh báo **transitive dependencies** (`1 Critical`, `12 High`, `2 Moderate`, `4 Low`) — chủ yếu nằm ở nhánh server/build không đụng attack surface web (`8` trong `firebase > @firebase/database > websocket-driver`, `4` trong `@grpc/grpc-js`, `1` `source-map-js` build-time, `1` `re2js`, `4` `fast-uri`, `1` `zod@4.4.3`); theo dõi nâng cấp định kỳ và lưu ý bật CSP enforcement/COOP sau khi kiểm thử đầy đủ OAuth popup + WebGPU worker |
