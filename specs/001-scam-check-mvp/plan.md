# Implementation Plan: Kiểm tra nội dung nghi lừa đảo trên điện thoại (Đợt 1)

**Branch**: `001-scam-check-mvp` | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-scam-check-mvp/spec.md`

## Summary

Ứng dụng Flutter (Android trước, giữ biên dịch được trên iOS) cho người dùng dán tin nhắn, chọn ảnh
chụp màn hình hoặc chia sẻ nội dung vào, rồi nhận một trong ba mức **Nguy hiểm / Đáng ngờ / Chưa
thấy dấu hiệu**, kèm lý do dễ hiểu, việc nên làm và nút "Đọc to".

- **Chữ trong ảnh** được đọc ngay trên máy (ML Kit). Chỉ phần chữ được gửi đi.
- **Backend NestJS** (TypeScript, Docker, Cloud Run) không lưu nội dung. Backend gọi mô hình AI qua
  interface `ScamAnalyzer` (mặc định Claude Haiku 5.5, dự phòng Gemini 3.1 Flash-Lite trả phí), kết
  hợp với bộ luật tiếng Việt, rồi lọc mọi khẳng định "an toàn" trước khi trả kết quả.
- **Hạn mức:** 10 lượt đầy đủ mỗi lượt cài đặt mỗi ngày và một trần chi phí AI chung theo ngày, đếm
  bằng Upstash Redis. Hết lượt hoặc hết ngân sách thì chuyển sang kiểm tra cơ bản bằng luật.
- **Đánh giá:** bộ mẫu ≥ 300 tin đo tỷ lệ phát hiện đúng và báo nhầm. CI trên GitHub Actions chặn
  thay đổi làm giảm chất lượng.
- **Chi phí ước tính** ≈ 150.000đ/tháng ở 1.000 lượt/ngày, trần cứng ≈ 180.000đ.

## Technical Context

**Language/Version**: Dart 3 / Flutter stable (app); TypeScript 5 trên Node.js 22 LTS (backend)

**Primary Dependencies**:
- App: `flutter_riverpod`, `dio`, `image_picker`, `google_mlkit_text_recognition`,
  `receive_sharing_intent`, `flutter_tts`, `shared_preferences`.
- Backend: NestJS 11, `@anthropic-ai/sdk`, `@google/genai` (adapter dự phòng), `ioredis` hoặc
  `@upstash/redis`, `zod` (kiểm tra schema), `@nestjs/throttler`.

**Storage**: Upstash Redis (gói miễn phí), chỉ lưu bộ đếm lượt và ngân sách, tự hết hạn sau 48 giờ.
Không có cơ sở dữ liệu. Nội dung người dùng không lưu ở đâu (research R4).

**Testing**:
- Backend: Jest, Supertest, test hợp đồng cho adapter AI với HTTP fixture.
- App: `flutter_test` (widget test và kiểm tra khả năng tiếp cận), `integration_test` (đọc chữ trong ảnh).
- Đánh giá độ chính xác: `npm run eval`.

**Target Platform**: Android 8.0+ (API 26+) để phát triển và thử. iOS 15+ giữ biên dịch được nhưng
chưa phát hành. Backend chạy Linux container trên Google Cloud Run, khu vực `asia-southeast1`.

**Project Type**: Mobile app và API (hai dự án trong một repo).

**Performance Goals**:
- Tin chữ có kết quả trong 10 giây (p95), ảnh trong 15 giây (p95) (SC-004).
- Thời gian chờ AI 8 giây, đọc chữ trên máy dưới 3 giây.

**Constraints**:
- Chi phí cloud và AI dưới 200.000đ/tháng.
- Không lưu nội dung; ảnh không rời máy; khoá API chỉ ở server.
- Không đăng nhập; không có định danh bền vững qua các lần cài.

**Scale/Scope**:
- Thiết kế cho 1.000 lượt đầy đủ/ngày; kiểm tra cơ bản không giới hạn số lượt.
- App có khoảng 6 màn hình (`contracts/app-screens.md`); API có 3 endpoint.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Nguyên tắc (Hiến pháp v1.0.1) | Cách kế hoạch đáp ứng | Trước P0 | Sau P1 |
|---|---|---|---|
| **I. Không khẳng định an toàn** | Chỉ có ba mức, không mức nào mang nghĩa an toàn. `SafetyGuard` lọc mọi chuỗi trả về (data-model). Mức "Chưa thấy dấu hiệu" luôn có `caution`. Khi lỗi thì trả "Chưa thể kiểm tra", không bao giờ tự hạ xuống "Chưa thấy dấu hiệu". Kết hợp AI và luật lấy mức nghiêm trọng hơn. Biểu tượng cho mức thấp nhất không dùng dấu tích hay khiên (app-screens). Có test cho bộ lọc và cho file chuỗi giao diện. | ✅ | ✅ |
| **II. Riêng tư và bí mật** | Không lưu nội dung ở server hay trên máy. Log chỉ ghi các trường cho phép (R9). Ảnh đọc trên máy. Nhà cung cấp AI dùng gói không huấn luyện; nhật ký Gemini phải tắt; cấm gói miễn phí (R1). Khoá API nằm trong Secret Manager / GitHub Secrets. Chỉ commit `.env.example`. CI chạy gitleaks. Có test chuỗi đánh dấu (SC-006). | ✅ | ✅ |
| **III. Giao diện cho người lớn tuổi** | Chữ ≥ 20sp, mức kết quả ≥ 28sp, vùng bấm ≥ 56dp, tương phản AA, chạy được ở cỡ chữ ×2. Mỗi màn hình một nút chính. Luồng chính ≤ 3 lần bấm. Mức kết quả có chữ, biểu tượng và màu. Có nút đọc to. CI kiểm tra bằng `meetsGuideline` (tương đương axe cho Flutter). | ✅ | ✅ |
| **IV. Test nghiệp vụ quan trọng** | Có test bắt buộc cho: chấm điểm luật, ánh xạ và kết hợp mức, bộ lọc an toàn, lỗi và quá thời gian, hạn mức và ngân sách, không lưu nội dung, hợp đồng adapter. Test chạy không cần mạng, dùng `FakeAnalyzer` và Redis giả lập. | ✅ | ✅ |
| **V. Độ chính xác đo được** | Bộ mẫu có phiên bản (≥ 300 tin, ẩn danh, theo 9 loại). `npm run eval` báo cáo phát hiện đúng, báo nhầm, bỏ sót, precision, F1, tổng và theo loại. Kết quả ghi vào `docs/danh-gia.md`. CI chặn khi phát hiện đúng giảm quá 2 điểm so với `eval/baseline.json`. | ✅ | ✅ |
| **VI. Chi phí < 200.000đ/tháng** | Có ước tính chi phí (R5): ≈ 150.000đ, trần ≈ 180.000đ. Giới hạn token đầu ra, tắt suy luận mở rộng, dùng bộ nhớ đệm cho phần hướng dẫn. Hạn mức theo lượt cài, hạn mức chi phí chung và chống spam theo IP. Xuống cấp sang kiểm tra cơ bản. Cảnh báo ngân sách 50/80/100%. | ✅ | ✅ |
| **Tài liệu tiếng Việt** | Mọi tài liệu trong `specs/` và `docs/` viết tiếng Việt; mã nguồn và commit dùng tiếng Anh. | ✅ | ✅ |
| **Quy trình và CI** | Làm việc qua PR. GitHub Actions chạy lint, kiểm tra kiểu, test, gitleaks, kiểm tra khả năng tiếp cận và đánh giá. | ✅ | ✅ |

**Kết quả:** đạt toàn bộ cả trước và sau thiết kế, không có vi phạm cần giải trình.

**Rủi ro cần theo dõi** (không phải vi phạm):

1. Chưa xác minh độ chính xác của ML Kit với dấu tiếng Việt (R6). Có thử nghiệm sớm và phương án
   Tesseract.
2. Giá AI lấy một phần từ nguồn thứ ba (R1). Có cổng so sánh trên bộ mẫu và hạn mức chi phí cấu hình
   được, nên ngân sách vẫn được giữ kể cả khi giá khác.
3. API không xác thực app, nên kẻ xấu có thể gọi thẳng với nhiều mã cài đặt giả. Thiệt hại tối đa bị
   chặn bởi hạn mức chi phí chung; trong trường hợp đó người dùng thật chỉ được kiểm tra cơ bản.
   Xác thực thiết bị (Play Integrity / App Attest) để sang đợt sau, đúng với phần làm rõ.

## Project Structure

### Documentation (this feature)

```text
specs/001-scam-check-mvp/
├── plan.md                      # File này
├── research.md                  # Phase 0: so sánh nhà cung cấp AI, lưu trữ, nơi chạy, đọc chữ trong ảnh
├── data-model.md                # Phase 1
├── quickstart.md                # Phase 1
├── contracts/
│   ├── checks-api.openapi.yaml  # API app ↔ backend
│   ├── ai-provider.md           # Interface ScamAnalyzer
│   └── app-screens.md           # Màn hình và câu chữ
├── checklists/requirements.md
└── tasks.md                     # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
app/                                  # Flutter
├── lib/
│   ├── main.dart
│   ├── l10n/vi.arb                   # Toàn bộ câu chữ giao diện (được quét cụm cấm)
│   ├── core/
│   │   ├── api/                      # Client dio, model CheckResult/QuotaInfo
│   │   ├── install_id.dart           # UUID ẩn danh
│   │   ├── ocr/                      # Bọc ML Kit (có thể đổi sang Tesseract)
│   │   ├── share/                    # receive_sharing_intent
│   │   ├── tts/                      # flutter_tts vi-VN
│   │   └── theme/                    # Cỡ chữ, màu, kích thước vùng bấm
│   └── features/
│       ├── onboarding/               # M0 thông báo riêng tư
│       ├── check/                    # M1, M2, M3
│       └── result/                   # M4, M5
├── test/                             # Widget test, kiểm tra khả năng tiếp cận, quét chuỗi
├── integration_test/                 # Đọc chữ trong ảnh mẫu trên máy ảo
├── android/  ios/
└── pubspec.yaml

backend/                              # NestJS
├── src/
│   ├── main.ts  app.module.ts
│   ├── config/                       # Kiểm tra biến môi trường (zod), dừng ngay nếu thiếu khoá
│   ├── checks/                       # CheckController, CheckService (điều phối)
│   ├── analysis/
│   │   ├── scam-analyzer.ts          # Interface
│   │   ├── prompt/                   # Hướng dẫn hệ thống, ví dụ mẫu, JSON schema dùng chung
│   │   ├── anthropic.analyzer.ts
│   │   ├── gemini.analyzer.ts
│   │   └── fake.analyzer.ts
│   ├── rules/                        # Bộ luật tiếng Việt và cách chấm điểm
│   ├── safety/                       # SafetyGuard (lọc khẳng định an toàn)
│   ├── quota/                        # Lượt theo installId và ngân sách chung (Redis + Lua)
│   └── logging/                      # Interceptor chỉ ghi các trường cho phép
├── scripts/eval.ts                   # npm run eval
├── test/                             # unit, e2e, contract
├── Dockerfile  docker-compose.yml  .env.example
└── package.json

eval/
├── dataset/v1/{samples.jsonl, images/, ocr/}
├── baseline.json
└── results/latest.json

docs/
├── danh-gia.md                       # Kết quả đánh giá mới nhất
├── chinh-sach-rieng-tu.md
└── kien-truc.md

.github/workflows/
├── backend-ci.yml  app-ci.yml  secret-scan.yml  eval.yml
```

**Structure Decision**: một repo gồm hai dự án, `app/` (Flutter) và `backend/` (NestJS), cùng `eval/`
cho bộ mẫu, `docs/` cho tài liệu tiếng Việt và `.github/workflows/` cho CI. Không tách thư viện dùng
chung giữa app và backend: hai bên chỉ nối với nhau qua contract OpenAPI. Bộ luật và bộ lọc an toàn
chỉ nằm ở backend để có một bản cài đặt duy nhất, dùng chung với bộ đánh giá.

## Complexity Tracking

Không có vi phạm Hiến pháp. Ghi lại một thành phần thêm vào theo điều kiện người dùng đặt ra
("chỉ thêm cơ sở dữ liệu hoặc Redis nếu thật sự cần"):

| Thành phần | Vì sao cần | Phương án đơn giản hơn bị loại vì |
|---|---|---|
| Upstash Redis (gói miễn phí) | Cloud Run tắt máy về 0 và chạy nhiều bản cùng lúc, nên bộ đếm trong bộ nhớ sẽ mất hoặc lệch. Khi đó không giữ được 10 lượt/ngày (FR-027) và trần chi phí chung (FR-029). | Đếm trong bộ nhớ trên một máy luôn bật tốn khoảng 100.000–150.000đ/tháng, làm vỡ ngân sách, và vẫn mất số đếm khi khởi động lại. |
