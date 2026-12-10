---

description: "Danh sách việc cho Đợt 1: kiểm tra nội dung nghi lừa đảo"
---

# Tasks: Kiểm tra nội dung nghi lừa đảo trên điện thoại (Đợt 1)

**Input**: Design documents from `specs/001-scam-check-mvp/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: BẮT BUỘC cho nghiệp vụ quan trọng theo Hiến pháp Nguyên tắc IV (chấm điểm, ánh xạ mức, bộ
lọc an toàn, lỗi/timeout, hạn mức/ngân sách, không lưu nội dung, hợp đồng adapter). Các test này được
viết trước và phải FAIL trước khi cài đặt.

**Organization**: Nhóm theo user story trong spec.md. Thứ tự: US1 (P1) → US2, US4, US5 (P2) → US3 (P3).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Chạy song song được (khác file, không phụ thuộc việc chưa xong)
- **[Story]**: US1–US5 theo spec.md
- Đường dẫn theo cấu trúc trong plan.md: `app/` (Flutter), `backend/` (NestJS), `eval/`, `docs/`,
  `.github/workflows/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Khởi tạo hai dự án, công cụ chất lượng và quét bí mật

- [X] T001 Tạo cây thư mục gốc theo plan.md (`app/`, `backend/`, `eval/dataset/v1/{images,ocr}/`, `eval/results/`, `docs/`, `.github/workflows/`) và `.gitignore` gốc chặn `.env`, `*.keystore`, `key.properties`, `google-services.json`, `GoogleService-Info.plist`, `eval/results/*.tmp` trong `.gitignore`
- [X] T002 Khởi tạo dự án NestJS 11 + TypeScript strict trên Node 22 trong `backend/` (package.json có các script `start:dev`, `build`, `lint`, `typecheck`, `test`, `test:e2e`, `eval`) tại `backend/package.json`
- [X] T003 [P] Khởi tạo dự án Flutter `app/` (org `vn.scamshield`, Android minSdk 26, iOS 15, chỉ hướng dọc) và thêm phụ thuộc theo research R7 vào `app/pubspec.yaml`
- [X] T004 [P] Cấu hình ESLint + Prettier cho backend trong `backend/eslint.config.mjs` và `backend/.prettierrc`
- [X] T005 [P] Cấu hình `flutter_lints` mức chặt trong `app/analysis_options.yaml`
- [X] T006 [P] Tạo `backend/.env.example` (không có giá trị thật) với các biến: `PORT`, `AI_PROVIDER`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL=claude-haiku-5-5`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `AI_PRICE_INPUT_PER_MTOK`, `AI_PRICE_CACHED_INPUT_PER_MTOK`, `AI_PRICE_OUTPUT_PER_MTOK`, `REDIS_URL`, `QUOTA_DAILY_FULL=10`, `BUDGET_DAILY_MICRO_USD=210000`, `AI_TIMEOUT_MS=8000`, `FAKE_MODE`
- [X] T007 [P] Tạo `backend/Dockerfile` nhiều tầng (build → runtime node:22-slim, user không phải root, chỉ copy `dist/` và production deps) và `backend/docker-compose.yml` có service `redis:7-alpine` cho phát triển cục bộ
- [X] T008 [P] Tạo workflow quét bí mật bằng gitleaks chạy trên mọi push/PR trong `.github/workflows/secret-scan.yml`
- [X] T009 [P] Tạo `README.md` gốc (tiếng Việt): mô tả sản phẩm, cấu trúc repo, liên kết tới `specs/001-scam-check-mvp/quickstart.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Nền tảng dùng chung cho mọi story: cấu hình, kiểu dữ liệu, ghi log không chứa nội dung, bộ lọc an toàn, interface AI, Redis, CI, khung app

**⚠️ CRITICAL**: Chưa làm user story nào trước khi xong phase này

### Backend

- [X] T010 Cài module cấu hình kiểm tra biến môi trường bằng zod, dừng khởi động khi thiếu khoá của `AI_PROVIDER` đang chọn (contracts/ai-provider.md mục 8) trong `backend/src/config/config.schema.ts` và `backend/src/config/config.module.ts`
- [X] T011 [P] Định nghĩa các kiểu liệt kê và kiểu dùng chung theo data-model.md (`RiskLevel`, `CheckStatus`, `CheckMode`, `InputType`, `ScamCategory`, `CheckResult`, `QuotaInfo`, `AnalyzerVerdict`, `RuleFinding`) trong `backend/src/common/types.ts`; thứ tự nghiêm trọng `danger > suspicious > no_sign` và hàm `maxSeverity()` theo data-model.md mục "Quy tắc kết hợp" trong `backend/src/common/severity.ts`
- [X] T012 [P] Viết test FAIL trước cho bộ lọc an toàn: cụm cấm và biến thể (viết hoa, không dấu, khoảng trắng thừa), câu trong danh sách cho phép không bị chặn, chuỗi trúng bị thay bằng câu thay thế (FR-014; data-model.md `CheckResult.reasons`, `CheckResult.actions`, `CheckResult.message`) trong `backend/test/unit/safety-guard.spec.ts`
- [X] T013 Cài `SafetyGuard` (chuẩn hoá bỏ dấu, danh sách cụm cấm, danh sách cho phép, câu thay thế) cho đến khi T012 xanh trong `backend/src/safety/safety-guard.ts`
- [X] T014 [P] Tạo hằng số câu chữ cố định tiếng Việt cho server: `CAUTION_TEXT` (data-model.md `CheckResult.caution`), thông báo `rejected`/`unavailable`, `BASIC_INCONCLUSIVE` ("Kiểm tra cơ bản chưa thấy dấu hiệu rõ ràng, nhưng chưa thể kết luận"), câu thay thế của SafetyGuard trong `backend/src/common/messages.vi.ts`
- [X] T015 [P] Viết test FAIL trước cho interceptor ghi log: mọi bản ghi chỉ chứa các khoá trong danh sách cho phép (research R9) và không chứa chuỗi đánh dấu gửi trong body (SC-006) trong `backend/test/unit/logging.interceptor.spec.ts`
- [X] T016 Cài logger JSON ra stdout + `LoggingInterceptor` chỉ ghi trường cho phép, tắt log body mặc định của Nest, làm sạch lỗi SDK trong `backend/src/logging/logging.interceptor.ts` và `backend/src/logging/json-logger.ts`
- [X] T017 [P] Định nghĩa interface `ScamAnalyzer`, `AnalysisInput`, `AnalyzerOutcome` đúng contracts/ai-provider.md trong `backend/src/analysis/scam-analyzer.ts`
- [X] T018 [P] Cài `FakeAnalyzer` điều khiển bằng `FAKE_MODE` (`danger|suspicious|no_sign|timeout|invalid|rate_limited|refused`) để test và chạy cục bộ không tốn tiền trong `backend/src/analysis/fake.analyzer.ts`
- [X] T019 [P] Cài `AnalyzerFactory` chọn adapter theo `AI_PROVIDER` trong `backend/src/analysis/analyzer.factory.ts`
- [X] T020 [P] Tạo `RedisModule` (kết nối qua `REDIS_URL`, hỗ trợ Upstash qua TLS) và bộ giả lập Redis trong bộ nhớ cho test trong `backend/src/redis/redis.module.ts` và `backend/test/support/fake-redis.ts`
- [X] T021 [P] Cài endpoint `GET /healthz` không gọi AI/Redis (contracts/checks-api.openapi.yaml) trong `backend/src/health/health.controller.ts`
- [X] T022 Tạo workflow CI backend: `npm ci`, lint, typecheck, test, test:e2e, build Docker (không push) trong `.github/workflows/backend-ci.yml`

### App

- [X] T023 [P] Tạo theme cho người lớn tuổi: chữ nội dung 20sp, tiêu đề/mức kết quả ≥ 28sp, nút tối thiểu 56×56dp, màu ba mức theo contracts/app-screens.md M4, tương phản ≥ 4.5:1 trong `app/lib/core/theme/app_theme.dart`
- [X] T024 [P] Tạo file câu chữ tiếng Việt cho toàn bộ màn hình theo contracts/app-screens.md và bật `flutter gen-l10n` trong `app/lib/l10n/vi.arb` và `app/l10n.yaml`
- [X] T025 [P] Viết test quét `vi.arb`: không chuỗi nào chứa cụm cấm của Nguyên tắc I (so khớp không dấu) trong `app/test/l10n_safety_test.dart`
- [X] T026 [P] Cài `InstallIdService` sinh UUID v4 lần đầu và lưu bằng `shared_preferences` (data-model.md `CheckRequest.installId`) trong `app/lib/core/install_id.dart`
- [X] T027 [P] Tạo model Dart ánh xạ JSON theo contracts/checks-api.openapi.yaml và data-model.md (`CheckResult.status`, `CheckResult.level`, `CheckResult.mode`, `CheckResult.reasons`, `CheckResult.actions`, `CheckResult.caution`, `CheckResult.message`, `CheckResult.quota`, `QuotaInfo.fullRemaining`, `QuotaInfo.fullLimit`, `QuotaInfo.resetsAt`); giá trị lạ của `level` coi như lỗi, không bao giờ coi là `no_sign` trong `app/lib/core/api/models.dart`
- [X] T028 Cài `ApiClient` bằng dio: base URL từ `--dart-define=API_BASE_URL`, header `X-Install-Id`, timeout 20 giây, không tự thử lại, không cache phản hồi; mọi lỗi mạng trả về trạng thái "unavailable" phía app trong `app/lib/core/api/api_client.dart`
- [X] T029 Dựng `main.dart` với Riverpod, theme, l10n tiếng Việt, router tối giản (onboarding → check → result) trong `app/lib/main.dart` và `app/lib/core/router.dart`
- [X] T030 Tạo workflow CI app: `flutter analyze`, `flutter test`, `flutter build apk --debug`, và `flutter build ios --no-codesign` trên macOS runner (bảo đảm iOS vẫn biên dịch được) trong `.github/workflows/app-ci.yml`

**Checkpoint**: Nền tảng xong. Có thể làm các user story.

---

## Phase 3: User Story 1 - Dán tin nhắn và nhận kết quả (Priority: P1) 🎯 MVP

**Goal**: Dán tin nhắn → bấm "Kiểm tra" → thấy một trong ba mức, 1–3 lý do, 1–3 việc nên làm, nút "Đọc to"; không có chữ "an toàn"; lỗi thì "Chưa thể kiểm tra".

**Independent Test**: Dán một tin lừa đảo mẫu và một tin bình thường mẫu (spec US1 kịch bản 1–5); mỗi tin có đúng một mức, có lý do và việc nên làm, tin bình thường có `caution`, không có cụm cấm.

### Tests for User Story 1 ⚠️ (viết trước, phải FAIL)

- [ ] T031 [P] [US1] Test bộ luật: mỗi luật trong nhóm research R3 bắt được ví dụ dương tính và không bắt ví dụ âm tính; công thức `RuleScore` và ngưỡng theo data-model.md `RuleFinding.weight` trong `backend/test/unit/rules.spec.ts`
- [ ] T032 [P] [US1] Test bộ hợp đồng chung cho adapter AI (6 trường hợp trong contracts/ai-provider.md), viết dạng hàm dùng lại được cho mọi adapter trong `backend/test/contract/analyzer.contract.ts`
- [ ] T033 [P] [US1] Test `CheckService` theo sơ đồ kết hợp trong data-model.md: AI thành công → `max(AI, luật nếu ≥ 0,7)`; AI lỗi + luật danger/suspicious → `basic`; AI lỗi + luật `none` → `unavailable`; `no_sign` độ tin cậy thấp (`AnalyzerVerdict.confidence = low`) + luật `none` → `unavailable`, không trừ lượt; `no_sign` độ tin cậy thấp + luật `suspicious` → `suspicious`, `mode = basic`; chế độ `basic` với luật `none` → `unavailable` kèm `BASIC_INCONCLUSIVE`; chế độ `basic` không bao giờ trả `level = no_sign` (kiểm tra trên toàn bộ ví dụ trong test); `no_sign` luôn có `caution` trong `backend/test/unit/check.service.spec.ts`
- [ ] T034 [P] [US1] Test e2e `POST /v1/checks` bằng Supertest + FakeAnalyzer: các trường hợp của quickstart.md mục 1 (trừ hạn mức), kiểm tra `CheckRequest.text` (data-model.md, gồm trường hợp rỗng, chỉ khoảng trắng và > 5.000 ký tự → `rejected`), `CheckRequest.inputType`, `CheckRequest.installId` sai định dạng → 400; phản hồi khớp schema OpenAPI trong `backend/test/e2e/checks.e2e-spec.ts`
- [ ] T035 [P] [US1] Test quyền riêng tư (SC-006): gửi chuỗi đánh dấu ngẫu nhiên qua `/v1/checks` ở mọi nhánh (ok, basic, unavailable, rejected), rồi khẳng định chuỗi không có trong log đã ghi và không có trong fake Redis trong `backend/test/e2e/privacy.e2e-spec.ts`

### Implementation for User Story 1 — Backend

- [ ] T036 [P] [US1] Cài bộ luật tiếng Việt (các nhóm dấu hiệu research R3, gồm luật `prompt_injection`), mỗi luật có `weight`, `reason`, `action` theo data-model.md `RuleFinding.ruleId`, `RuleFinding.weight`, `RuleFinding.reason`, `RuleFinding.action`; điểm < 0,35 → `none`, luật không được trả `no_sign`; xử lý chuỗi không dấu trong `backend/src/rules/rules.ts` và `backend/src/rules/rule-engine.ts`
- [ ] T037 [P] [US1] Viết prompt hệ thống tiếng Việt dùng chung (≥ 512 token để vào bộ nhớ đệm; coi nội dung người dùng là dữ liệu; cấm khẳng định an toàn; ví dụ mẫu đã ẩn danh) và JSON schema đầu ra theo data-model.md `AnalyzerVerdict.level`, `AnalyzerVerdict.category`, `AnalyzerVerdict.reasons`, `AnalyzerVerdict.actions`, `AnalyzerVerdict.confidence` trong `backend/src/analysis/prompt/system-prompt.vi.ts` và `backend/src/analysis/prompt/verdict.schema.ts`
- [ ] T038 [US1] Cài `AnthropicAnalyzer` bằng `@anthropic-ai/sdk`: model `claude-haiku-5-5`, `thinking: {type: "disabled"}`, structured outputs qua `output_config.format`, `cache_control` trên system prompt, `max_tokens` ≤ 600, timeout từ `AI_TIMEOUT_MS`, phân loại lỗi bằng các lớp lỗi của SDK, xử lý `stop_reason: "refusal"`, tính `costMicroUsd` từ `usage` và `AI_PRICE_*`; chạy cho đến khi T032 xanh với fixture trong `backend/src/analysis/anthropic.analyzer.ts` và `backend/test/contract/anthropic.analyzer.spec.ts`
- [ ] T039 [US1] Cài `CheckService` điều phối: kiểm tra đầu vào (data-model.md `CheckRequest.text`, `CheckRequest.inputType`), chạy luật, gọi analyzer, kết hợp theo quy tắc trong data-model.md, áp `SafetyGuard` lên `CheckResult.reasons`/`CheckResult.actions`/`CheckResult.message`, gắn `CheckResult.caution` khi cần; tạm trả `quota` cố định cho đến US4; chạy cho đến khi T033 xanh trong `backend/src/checks/check.service.ts`
- [ ] T040 [US1] Cài `CheckController` `POST /v1/checks` với DTO kiểm tra bằng zod (data-model.md `CheckRequest.text`, `CheckRequest.inputType`, `CheckRequest.installId`), luôn trả 200 với `status` nghiệp vụ theo contracts/checks-api.openapi.yaml; giới hạn thân yêu cầu 64 KB (lỗi 413); độ dài `text` kiểm tra trong service để trả `rejected`, không kiểm tra trong DTO; chạy cho đến khi T034, T035 xanh trong `backend/src/checks/check.controller.ts` và `backend/src/checks/check.dto.ts`

### Implementation for User Story 1 — App

- [ ] T041 [P] [US1] Màn hình M0 thông báo riêng tư lần đầu (FR-025, contracts/app-screens.md M0), ghi cờ đã xem vào `shared_preferences`; số ngày `{N}` lấy từ `--dart-define=AI_RETENTION_DAYS`, trong `app/lib/features/onboarding/privacy_notice_screen.dart`
- [ ] T042 [P] [US1] Cài `TtsService` với `flutter_tts` `vi-VN`: kiểm tra ngôn ngữ có sẵn, đọc lần lượt mức → lý do → việc nên làm → caution, bấm lại để dừng (FR-017) trong `app/lib/core/tts/tts_service.dart`
- [ ] T043 [US1] Cài `CheckController` (Riverpod): giữ nội dung và kết quả chỉ trong state, xoá khi rời màn hình (FR-024), chặn rỗng và > 5.000 ký tự trước khi gửi (data-model.md `CheckRequest.text`) trong `app/lib/features/check/check_controller.dart`
- [ ] T044 [US1] Màn hình M1 (ô nhập lớn, nút "Kiểm tra", nút phụ "Chọn ảnh chụp màn hình" tạm ẩn cho đến US2) và M3 (đang kiểm tra, nút Huỷ) theo contracts/app-screens.md trong `app/lib/features/check/check_screen.dart`
- [ ] T045 [US1] Màn hình M4 kết quả (thẻ mức theo bảng M4 với chữ + biểu tượng + màu; nhãn "Kết quả kiểm tra cơ bản" khi `mode = basic`; mục "Vì sao?", "Bạn nên làm gì?"; hộp caution; nút "Đọc to" và "Kiểm tra tin khác") trong `app/lib/features/result/result_screen.dart` và `app/lib/features/result/risk_card.dart`
- [ ] T046 [US1] Màn hình M5 "Chưa thể kiểm tra lúc này" kèm caution, nút "Thử lại", thông báo mất mạng riêng (FR-015) trong `app/lib/features/result/unavailable_screen.dart`
- [ ] T047 [P] [US1] Widget test luồng US1 với ApiClient giả: ba mức hiển thị đúng chữ/biểu tượng/màu, `no_sign` luôn có caution, ô rỗng hiện nhắc và không gọi API, "Kiểm tra tin khác" xoá nội dung, ≤ 3 lần bấm (FR-021) trong `app/test/features/check_flow_test.dart`
- [ ] T048 [P] [US1] Test khả năng tiếp cận cho M0, M1, M3, M4 (đủ ba mức và có nhãn `basic`), M5 (cả biến thể hết lượt): `meetsGuideline(androidTapTargetGuideline)`, `iOSTapTargetGuideline`, `labeledTapTargetGuideline`, `textContrastGuideline`, và chạy với `textScaler` 2.0 không tràn chữ (FR-020) trong `app/test/accessibility_test.dart`

**Checkpoint**: US1 chạy được từ đầu đến cuối với FakeAnalyzer và với Claude Haiku 5.5. ⚠️ Chưa được triển khai công khai trước khi xong US4, vì chưa có hạn mức chi phí (Nguyên tắc VI).

---

## Phase 4: User Story 2 - Kiểm tra bằng ảnh chụp màn hình (Priority: P2)

**Goal**: Chọn một ảnh → đọc chữ ngay trên máy → xem chữ đọc được → "Kiểm tra" → kết quả như US1; ảnh không rời máy.

**Independent Test**: Chọn ảnh mẫu lừa đảo và ảnh mẫu bình thường trong `eval/dataset/v1/images/` (spec US2 kịch bản 1–3); bật chế độ máy bay vẫn đọc được chữ.

### Tests for User Story 2 ⚠️

- [ ] T049 [P] [US2] Integration test trên máy ảo Android: đọc chữ từ các ảnh mẫu, đo tỷ lệ lỗi ký tự so với bản chữ chuẩn và ghi kết quả ra `eval/dataset/v1/ocr/{id}.txt` (research R6, R8) trong `app/integration_test/ocr_test.dart`
- [ ] T050 [P] [US2] Widget test M2: chữ đọc được hiển thị chỉ để xem; dưới 10 ký tự chữ/số thì báo không đọc được và không gọi API (FR-002a; data-model.md `CheckRequest.text`, phần ràng buộc của `image_ocr`); request gửi đi có `inputType = image_ocr` và không có dữ liệu ảnh; kiểm tra khả năng tiếp cận cho M2 (`meetsGuideline` cho vùng bấm, nhãn, tương phản; `textScaler` 2.0) trong `app/test/features/image_check_test.dart`

### Implementation for User Story 2

- [ ] T051 [P] [US2] Cài `OcrService` bọc `google_mlkit_text_recognition` (bộ Latin), chạy trên máy, đóng recognizer sau mỗi lần, bản sao tạm được xoá theo T087; tách interface để thay bằng Tesseract `vie` nếu cần trong `app/lib/core/ocr/ocr_service.dart`
- [ ] T052 [US2] Luồng chọn ảnh bằng `image_picker` (bộ chọn ảnh hệ thống trên Android 13+), giải thích bằng một câu trước khi xin quyền, gợi ý dán tin nhắn nếu bị từ chối (spec US2 kịch bản 3) trong `app/lib/features/check/image_picker_flow.dart`
- [ ] T053 [US2] Màn hình M2 xem chữ đọc từ ảnh (ảnh thu nhỏ, chữ đọc được, nút "Kiểm tra" và "Chọn ảnh khác") và bật nút "Chọn ảnh chụp màn hình" trên M1 trong `app/lib/features/check/ocr_preview_screen.dart` và `app/lib/features/check/check_screen.dart`
- [ ] T087 [US2] Xoá file ảnh tạm do `image_picker` tạo trong thư mục cache ngay sau khi đọc chữ xong hoặc khi rời M2, và dọn thư mục cache của bộ chọn ảnh mỗi lần mở app (FR-024); test bằng thư mục tạm giả để khẳng định không còn file ảnh trong `app/lib/core/ocr/temp_file_cleaner.dart` và `app/test/core/temp_file_cleaner_test.dart`
- [ ] T054 [US2] Đo thử ML Kit trên ≥ 30 ảnh chụp màn hình tiếng Việt (Zalo, SMS, Messenger), ghi tỷ lệ lỗi ký tự và quyết định giữ ML Kit hay đổi sang Tesseract theo tiêu chí research R6 vào `docs/danh-gia.md` mục "Đọc chữ trong ảnh"

**Checkpoint**: US1 và US2 đều chạy độc lập.

---

## Phase 5: User Story 4 - Giới hạn lượt kiểm tra mỗi ngày (Priority: P2)

**Goal**: 10 lượt đầy đủ mỗi mã cài đặt mỗi ngày (giờ Việt Nam, theo đồng hồ server), trần chi phí AI chung theo ngày; hết lượt hoặc hết ngân sách thì kiểm tra cơ bản không giới hạn; lỗi không trừ lượt.

**Independent Test**: Gọi 11 lần cùng `X-Install-Id`: lần 11 có `mode = basic`, `fullRemaining = 0`; đặt ngân sách bằng 0 thì mọi lần là `basic`; lỗi AI không trừ lượt (spec US4 kịch bản 1–4, quickstart.md mục 1).

### Tests for User Story 4 ⚠️

- [ ] T055 [P] [US4] Test `QuotaService` với fake Redis: trừ lượt nguyên tử khi chạy đồng thời, khoá và hết hạn đúng data-model.md `QuotaCounter` (khoá `q:{installId}:{YYYY-MM-DD}`, TTL 48 giờ), ngày tính theo Asia/Ho_Chi_Minh từ đồng hồ server (đổi giờ client không ảnh hưởng), `QuotaInfo.resetsAt` là 00:00 hôm sau giờ Việt Nam trong `backend/test/unit/quota.service.spec.ts`
- [ ] T056 [P] [US4] Test `BudgetService`: cộng chi phí theo data-model.md `DailyBudget` (khoá `b:{YYYY-MM-DD}`, micro-USD, TTL 48 giờ); từ chối gọi AI khi `đã dùng + estimateMaxCostMicroUsd > BUDGET_DAILY_MICRO_USD` trong `backend/test/unit/budget.service.spec.ts`
- [ ] T057 [P] [US4] Test e2e hạn mức: 10 lượt `full` rồi lượt 11 với tin lừa đảo là `basic` và không bị chặn, lượt 11 với tin bình thường → `unavailable`; lỗi/timeout/`rejected` không trừ lượt; `GET /v1/quota` trả đúng `QuotaInfo.fullRemaining`, `QuotaInfo.fullLimit`, `QuotaInfo.resetsAt` (data-model.md); spam vượt giới hạn IP thì trả 429 trong `backend/test/e2e/quota.e2e-spec.ts`

### Implementation for User Story 4

- [ ] T058 [P] [US4] Cài `QuotaService` theo data-model.md `QuotaCounter` (khoá `q:{installId}:{YYYY-MM-DD}`, giá trị, hết hạn 48 giờ) và trả `QuotaInfo.fullRemaining`, `QuotaInfo.fullLimit`, `QuotaInfo.resetsAt` (script Lua: đọc, kiểm tra, tăng và đặt hạn dùng trong một lệnh; cộng lượt chỉ sau khi AI thành công) trong `backend/src/quota/quota.service.ts` và `backend/src/quota/quota.lua.ts`
- [ ] T059 [P] [US4] Cài `BudgetService` theo data-model.md `DailyBudget` (khoá `b:{YYYY-MM-DD}`, micro-USD, hết hạn 48 giờ) (kiểm tra trước khi gọi bằng `estimateMaxCostMicroUsd`, cộng chi phí thực tế sau khi gọi) trong `backend/src/quota/budget.service.ts`
- [ ] T060 [US4] Tích hợp hạn mức và ngân sách vào `CheckService`: hết lượt hoặc hết ngân sách thì chỉ chạy luật (`mode = basic`, không gửi nội dung tới AI); trả `quota` thật thay cho giá trị tạm của T039 trong `backend/src/checks/check.service.ts`
- [ ] T061 [US4] Cài `GET /v1/quota` theo contracts/checks-api.openapi.yaml trong `backend/src/quota/quota.controller.ts`
- [ ] T062 [US4] Bật `@nestjs/throttler` chống spam theo IP (30 yêu cầu/phút mỗi IP, lưu trong bộ nhớ từng máy; chỉ để chống dồn dập, không phải hạn mức ngày) trong `backend/src/app.module.ts`
- [ ] T063 [P] [US4] App: hiển thị "Hôm nay còn {n} lượt kiểm tra đầy đủ" và thông báo hết lượt trên M1, cập nhật từ `CheckResult.quota` và `GET /v1/quota` khi mở app (data-model.md `QuotaInfo.fullRemaining`, `QuotaInfo.resetsAt`) trong `app/lib/features/check/quota_banner.dart`
- [ ] T064 [P] [US4] Widget test: banner đếm lượt giảm sau một lần `full`, hiện câu hết lượt khi `fullRemaining = 0`, kết quả `basic` có nhãn "Kết quả kiểm tra cơ bản", và hết lượt + kiểm tra cơ bản không thấy gì thì hiện M5 với thông báo `BASIC_INCONCLUSIVE`, không có nút "Thử lại" trong `app/test/features/quota_banner_test.dart`

**Checkpoint**: Chi phí đã có trần. Có thể triển khai thử nghiệm (Phase 8, T082–T084).

---

## Phase 6: User Story 5 - Đo tỷ lệ phát hiện đúng và báo nhầm (Priority: P2)

**Goal**: Bộ mẫu ≥ 300 tin đã ẩn danh; `npm run eval` báo cáo chỉ số theo FR-031/FR-032 cho chế độ `basic` và `full`; CI chặn khi tỷ lệ phát hiện đúng giảm quá 2 điểm; so sánh nhà cung cấp (research R1).

**Independent Test**: Chạy `npm run eval -- --mode basic` và `--mode full` (quickstart.md mục 3); báo cáo có đủ chỉ số tổng và theo loại, ghi `docs/danh-gia.md`.

### Tests for User Story 5 ⚠️

- [ ] T065 [P] [US5] Test hàm tính chỉ số với bộ dữ liệu nhỏ biết trước đáp án: định nghĩa FR-032 (phát hiện đúng = danger hoặc suspicious; báo nhầm = tin bình thường bị xếp danger; `unavailable` đếm riêng và vẫn nằm trong mẫu số; `scamUnavailableRate` và `normalUnavailableRate` tính đúng, kể cả khi mẫu số bằng 0) cho các trường của data-model.md `EvalReport.overall`, `EvalReport.byCategory` trong `backend/test/unit/eval-metrics.spec.ts`

### Implementation for User Story 5

- [ ] T066 [P] [US5] Script kiểm tra bộ mẫu: đúng schema theo data-model.md (`EvalSample.id` duy nhất; `EvalSample.label`; `EvalSample.category` bắt buộc khi là scam; `EvalSample.inputType`; `EvalSample.text`; `EvalSample.imagePath`; `EvalSample.source`) và ràng buộc cả bộ (≥ 150 scam, ≥ 150 normal, mỗi loại ≥ 10, ≥ 30 mẫu ảnh); quét số điện thoại, số tài khoản, tên miền thật chưa ẩn danh trong `backend/scripts/validate-dataset.ts`
- [ ] T067 [US5] Soạn bộ mẫu v1: ≥ 150 tin lừa đảo theo 9 loại từ nguồn công khai (cảnh báo của ngân hàng, công an, báo chí), đã ẩn danh, ghi `EvalSample.source`; ≥ 150 tin bình thường tự soạn, gồm cả tin "khó" (OTP thật của ngân hàng, thông báo giao hàng thật); ≥ 30 ảnh chụp màn hình tự dựng trong `eval/dataset/v1/samples.jsonl` và `eval/dataset/v1/images/`
- [ ] T068 [US5] Cài `npm run eval` (`--mode basic|full`, `--provider`): chạy toàn bộ mẫu qua chính `CheckService` (mẫu ảnh đọc chữ từ `eval/dataset/v1/ocr/`), tính chỉ số (gồm tỷ lệ "Chưa thể kiểm tra" riêng cho tin lừa đảo và tin bình thường, ở từng chế độ: `EvalReport.overall.scamUnavailableRate`, `EvalReport.overall.normalUnavailableRate` theo data-model.md), ghi `eval/results/latest.json` theo data-model.md `EvalReport` và cập nhật bảng trong `docs/danh-gia.md`, in tổng chi phí `EvalReport.costMicroUsd`; dừng khi chi phí vượt 20.000 micro-USD trong `backend/scripts/eval.ts` và `backend/scripts/eval-metrics.ts`
- [ ] T069 [US5] Thêm cổng so sánh với mốc: thoát mã ≠ 0 khi `detectionRate` (tổng) giảm quá 2 điểm phần trăm so với `eval/baseline.json`; tạo baseline đầu tiên từ lần chạy hợp lệ, trong `backend/scripts/eval.ts` và `eval/baseline.json`
- [ ] T070 [P] [US5] Cài `GeminiAnalyzer` (gói trả phí, `@google/genai`, đầu ra JSON theo schema dùng chung, không bật suy luận) và chạy bộ hợp đồng T032 với fixture trong `backend/src/analysis/gemini.analyzer.ts` và `backend/test/contract/gemini.analyzer.spec.ts`
- [ ] T071 [US5] Tạo workflow đánh giá: mọi PR chạy `--mode basic`; PR đổi `backend/src/{analysis,rules,safety}/**` hoặc `eval/**` chạy thêm `--mode full` với `ANTHROPIC_API_KEY` từ GitHub Secrets; lưu `latest.json` làm artifact trong `.github/workflows/eval.yml`
- [ ] T072 [US5] Chạy so sánh nhà cung cấp trên bộ mẫu (Anthropic và Gemini), ghi bảng kết quả + chi phí, và chốt nhà cung cấp mặc định theo tiêu chí research R1 (rẻ nhất mà đạt SC-001, SC-002) vào `docs/danh-gia.md` mục "Chọn nhà cung cấp AI"
- [ ] T073 [US5] Hiệu chỉnh ngưỡng luật (data-model.md `RuleFinding.weight`, ngưỡng 0,7 và 0,35) và prompt dựa trên kết quả đánh giá; chỉ dùng tập phát triển (70% bộ mẫu), báo cáo số cuối cùng trên tập kiểm tra giữ riêng (30%) trong `backend/src/rules/rules.ts` và `eval/dataset/v1/split.json`

**Checkpoint**: Có số đo thật để chặn hồi quy và để trích dẫn trong README/CV.

---

## Phase 7: User Story 3 - Chia sẻ từ ứng dụng khác vào (Priority: P3)

**Goal**: Chia sẻ một đoạn chữ hoặc một ảnh vào Scam Shield → app mở với nội dung điền sẵn, không tự kiểm tra; loại không hỗ trợ thì báo rõ.

**Independent Test**: Từ app Tin nhắn và Thư viện ảnh trên Android, chia sẻ chữ và ảnh (spec US3 kịch bản 1–3).

### Tests for User Story 3 ⚠️

- [ ] T074 [P] [US3] Widget test `ShareHandler` với nguồn chia sẻ giả: chữ → M1 điền sẵn, ảnh → M2, nhiều ảnh/video/file → thông báo loại không hỗ trợ; không lần nào tự gọi API (FR-004); kiểm tra khả năng tiếp cận cho thông báo loại không hỗ trợ (M6) trong `app/test/features/share_test.dart`

### Implementation for User Story 3

- [ ] T075 [P] [US3] Khai báo intent filter `ACTION_SEND` cho `text/plain` và `image/*` (không khai báo `SEND_MULTIPLE`) trong `app/android/app/src/main/AndroidManifest.xml`
- [ ] T076 [P] [US3] Thêm target iOS Share Extension và App Group theo hướng dẫn của `receive_sharing_intent`, chỉ cần biên dịch được, trong `app/ios/ShareExtension/` và `app/ios/Runner.xcodeproj`
- [ ] T077 [US3] Cài `ShareHandler`: nhận nội dung khi app mở nguội và khi đang chạy, chuyển tới M1/M2 qua router, xoá nội dung chia sẻ khỏi state sau khi dùng trong `app/lib/core/share/share_handler.dart`
- [ ] T088 [US3] Xoá file ảnh mà Share Extension hoặc `receive_sharing_intent` chép vào thư mục App Group hay cache sau khi đọc chữ xong, gọi `ReceiveSharingIntent.reset()` sau khi dùng (FR-024), trong `app/lib/core/share/share_handler.dart`

**Checkpoint**: Cả năm user story chạy độc lập.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Tài liệu, triển khai, kiểm chứng cuối

- [ ] T078 [P] Viết chính sách riêng tư tiếng Việt bằng lời đơn giản: nội dung gửi đi, không lưu, ảnh không rời máy, nhà cung cấp AI và thời gian họ lưu (research R1), mã cài đặt ẩn danh, trong `docs/chinh-sach-rieng-tu.md`; liên kết từ M0
- [ ] T079 [P] Viết tài liệu kiến trúc (sơ đồ app ↔ API ↔ AI/Redis, quy tắc kết hợp, chiến lược xuống cấp, bảng chi phí) trong `docs/kien-truc.md`
- [ ] T080 [P] Hoàn thiện README: ảnh chụp màn hình, số đo độ chính xác thật lấy từ `docs/danh-gia.md` (không làm tròn lên), cách chạy, công nghệ dùng, trong `README.md`
- [ ] T081 Rà toàn bộ log/lỗi phía app (không `print` nội dung, tắt log HTTP của dio ở bản release) trong `app/lib/core/api/api_client.dart`
- [ ] T082 Viết hướng dẫn triển khai Cloud Run (`asia-southeast1`, min 0, max 2, 512 MiB, khoá từ Secret Manager, `REDIS_URL` Upstash) và danh sách việc người dùng tự làm (tài khoản Anthropic/Google Cloud/Upstash, cảnh báo ngân sách 50/80/100%, giới hạn chi tiêu nhà cung cấp AI, tắt ghi nhật ký Gemini; kiểm tra thời hạn lưu của nhà cung cấp AI khớp với `AI_RETENTION_DAYS` và với `docs/chinh-sach-rieng-tu.md`; cân nhắc xin ZDR) trong `docs/trien-khai.md`
- [ ] T083 Thêm job triển khai thủ công (`workflow_dispatch`) build và đẩy ảnh lên Artifact Registry rồi deploy Cloud Run qua Workload Identity Federation (không dùng khoá JSON) trong `.github/workflows/deploy.yml`
- [ ] T084 Kiểm chứng sau triển khai: `/healthz`, chuỗi đánh dấu không xuất hiện trong Cloud Logging (SC-006), cảnh báo ngân sách đã bật, đo p95 thời gian phản hồi cho chữ và ảnh (SC-004); ghi kết quả vào `docs/danh-gia.md` mục "Vận hành"
- [ ] T085 Chạy toàn bộ quickstart.md (mục 1–5) trên máy ảo Android và ghi lại các điểm lệch vào `specs/001-scam-check-mvp/quickstart.md`
- [ ] T086 Soạn kịch bản và phiếu ghi cho buổi thử với ≥ 5 người từ 60 tuổi (SC-005: tự hoàn thành và giải thích lại được kết quả) trong `docs/thu-nghiem-nguoi-dung.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: không phụ thuộc
- **Foundational (Phase 2)**: sau Setup; CHẶN mọi user story
- **US1 (Phase 3)**: sau Foundational
- **US2 (Phase 4)**: sau Foundational; dùng màn hình M1/M4/M5 và `POST /v1/checks` của US1
- **US4 (Phase 5)**: sau Foundational; tích hợp vào `CheckService` của US1 (T039)
- **US5 (Phase 6)**: sau US1 (cần `CheckService` và bộ luật); T049 của US2 tạo chữ từ ảnh cho mẫu ảnh. Nếu US2 chưa xong, chạy đánh giá chỉ với mẫu chữ
- **US3 (Phase 7)**: sau US1; phần chia sẻ ảnh cần M2 của US2
- **Polish (Phase 8)**: T082–T084 (triển khai) cần US4; còn lại cần các story mong muốn

### User Story Dependencies

```text
Setup → Foundational → US1 ─┬─► US2 ──► US3 (ảnh)
                            ├─► US4 ──► Triển khai (T082–T084)
                            └─► US5 (mẫu ảnh cần T049 của US2)
```

### Within Each User Story

- Test viết trước và FAIL → cài đặt cho đến khi xanh
- Backend: luật/prompt → adapter → service → controller
- App: service → controller → màn hình → widget test

### Parallel Opportunities

- Phase 1: T003–T009 song song sau T001–T002
- Phase 2: T011, T012, T014, T015, T017–T021 (backend) song song với T023–T027 (app)
- US1: test T031–T035 song song; T036, T037 song song; phần app T041, T042 song song với backend
- Sau US1: US2 (app), US4 (backend) và US5 (dữ liệu và script) làm song song được
- T067 (soạn bộ mẫu) là việc dài, có thể bắt đầu ngay sau Phase 2, song song với US1

---

## Parallel Example: User Story 1

```bash
# Viết toàn bộ test US1 cùng lúc:
Task: "Test bộ luật trong backend/test/unit/rules.spec.ts"
Task: "Test hợp đồng adapter trong backend/test/contract/analyzer.contract.ts"
Task: "Test CheckService trong backend/test/unit/check.service.spec.ts"
Task: "Test e2e POST /v1/checks trong backend/test/e2e/checks.e2e-spec.ts"
Task: "Test quyền riêng tư trong backend/test/e2e/privacy.e2e-spec.ts"

# Song song giữa backend và app:
Task: "Bộ luật trong backend/src/rules/rules.ts"
Task: "Prompt và schema trong backend/src/analysis/prompt/"
Task: "Màn hình M0 trong app/lib/features/onboarding/privacy_notice_screen.dart"
Task: "TtsService trong app/lib/core/tts/tts_service.dart"
```

---

## Implementation Strategy

### MVP First (User Story 1 + hạn mức)

1. Phase 1 Setup → Phase 2 Foundational
2. Phase 3 US1 → **DỪNG và KIỂM CHỨNG** với FakeAnalyzer, rồi với Claude Haiku 5.5 trên máy cục bộ
3. Phase 5 US4 (bắt buộc trước khi cho người khác dùng, vì Nguyên tắc VI)
4. Triển khai thử (T082–T084) → demo

### Incremental Delivery

1. Setup + Foundational → nền tảng
2. US1 → demo cục bộ
3. US4 → triển khai thử (MVP có thể cho người khác dùng)
4. US5 → có số đo thật, chốt nhà cung cấp AI
5. US2 → ảnh chụp màn hình
6. US3 → chia sẻ vào
7. Polish → tài liệu, README cho CV, thử với người lớn tuổi

---

## Notes

- [P] = khác file, không phụ thuộc việc chưa xong
- Commit sau mỗi task hoặc nhóm task; không commit `.env` hay khoá
- Mọi câu chữ người dùng thấy đều qua `SafetyGuard` (backend) hoặc test quét `vi.arb` (app)
- Giá AI trong `AI_PRICE_*` MUST được đối chiếu với trang giá chính thức trước khi triển khai
