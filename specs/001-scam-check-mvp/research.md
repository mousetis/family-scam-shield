# Research: Kiểm tra nội dung nghi lừa đảo (Đợt 1)

**Feature**: `001-scam-check-mvp` | **Ngày**: 2026-12-10

Giả định tỷ giá: **1 USD ≈ 26.500đ**. Giá lấy ngày 2026-12-10, một phần từ nguồn thứ ba; MUST đối
chiếu lại trang giá chính thức trước khi triển khai (xem mục Nguồn).

---

## R1. Nhà cung cấp mô hình AI

### Bối cảnh tải và cách tính

- Tải thiết kế: 1.000 lượt đầy đủ/ngày ≈ **30.000 lượt/tháng** (SC-007).
- Mỗi lượt (ước tính): phần hướng dẫn cố định + ví dụ mẫu ~1.500 token (đặt trong bộ nhớ đệm), nội dung
  người dùng trung bình ~400 token (tối đa 5.000 ký tự ≈ 2.000 token), đầu ra JSON ngắn ~250 token,
  **không bật suy luận mở rộng** (token suy luận bị tính như đầu ra).
- Theo spec (FR-002), ảnh không rời máy nên **chỉ gửi chữ**. Khả năng đọc ảnh của mô hình vẫn được
  giữ trong interface (R2) cho các đợt sau nhưng Đợt 1 không dùng.

### So sánh

| Tiêu chí | Claude Haiku 5.5 (Anthropic) | Gemini 3.1 Flash-Lite (Google, gói trả phí) | GPT-5.4 nano (OpenAI) |
|---|---|---|---|
| Giá vào / ra (USD / 1M token) | 0,10 / 0,50 (đọc từ bộ nhớ đệm rẻ hơn nhiều) | 0,25 / 1,50 | 0,20 / 1,25 (nguồn thứ ba, chưa xác minh) |
| Chi phí ước tính / lượt | ≈ 0,00018 USD ≈ **4,8đ** | ≈ 0,00051 USD ≈ 13,5đ | ≈ 0,00042 USD ≈ 11đ |
| Chi phí / tháng ở 30.000 lượt | ≈ **143.000đ** | ≈ 405.000đ (vượt ngân sách) | ≈ 335.000đ (vượt ngân sách) |
| Số lượt/ngày tối đa trong ~170.000đ/tháng | ≈ 1.180 | ≈ 420 | ≈ 515 |
| Đọc ảnh | Có | Có | Có |
| Đầu ra JSON theo schema | Có (structured outputs) | Có | Có |
| Dùng dữ liệu để huấn luyện | Không, mặc định với API thương mại | Không với gói trả phí; **gói miễn phí có dùng** (cấm dùng) | Không, mặc định |
| Thời gian lưu | Xoá trong 30 ngày; có ZDR (không lưu) theo yêu cầu | Nhật ký giám sát lạm dụng 55 ngày; nhật ký dự án có thể đang **bật mặc định** với dự án mới, MUST tắt | Nhật ký giám sát lạm dụng 30 ngày; ZDR khi được duyệt |
| Độ chính xác tiếng Việt | Chưa có số đo độc lập đáng tin cho bài toán này | Thường được đánh giá tốt về đa ngôn ngữ, chưa có số đo cho bài toán này | Chưa có số đo cho bài toán này |

**Về độ chính xác tiếng Việt:** không có benchmark công khai nào đo đúng bài toán "nhận diện tin nhắn
lừa đảo tiếng Việt". Vì vậy quyết định cuối cùng MUST dựa trên bộ mẫu của chính dự án (FR-030), qua
bước so sánh thực nghiệm dưới đây, không dựa trên cảm nhận hay quảng cáo.

### Quyết định

- **Mặc định: Claude Haiku 5.5** (`claude-haiku-5-5`), suy luận tắt (`thinking: {type: "disabled"}`,
  được phép ở mức effort ≤ high), đầu ra theo JSON schema, bộ nhớ đệm cho phần hướng dẫn cố định
  (phần cố định MUST dài ≥ 512 token thì mới vào bộ nhớ đệm).
- **Dự phòng: Gemini 3.1 Flash-Lite, gói trả phí, đã tắt ghi nhật ký**, cài sau cùng interface. Dùng
  khi nhà cung cấp chính lỗi kéo dài hoặc khi kết quả so sánh tốt hơn rõ rệt, với hạn mức chung
  tính lại theo giá của nó.
- **Cổng chấp nhận (bắt buộc trước khi phát hành):** chạy bộ mẫu ≥ 300 tin trên ít nhất 2 nhà cung
  cấp. Chọn nhà cung cấp **rẻ nhất mà đạt SC-001 (phát hiện đúng ≥ 90%) và SC-002 (báo nhầm ≤ 5%)**.
  Nếu Haiku 5.5 không đạt mà bên khác đạt, đổi nhà cung cấp mặc định và giảm hạn mức chung cho vừa
  ngân sách. Chi phí mỗi lần chạy bộ mẫu ≈ 300 × 5–14đ, không đáng kể.
- Yêu cầu ZDR với Anthropic khi có người dùng thật (không bắt buộc cho Đợt 1 vì mặc định đã không
  huấn luyện và tự xoá trong 30 ngày). Chính sách riêng tư MUST ghi đúng thời gian lưu của nhà cung
  cấp đang dùng.

**Lý do:** chỉ Haiku 5.5 vừa ngân sách ở mức tải thiết kế, còn dư cho chi phí khác. Chính sách dữ
liệu đáp ứng Hiến pháp Nguyên tắc II. Interface (R2) giữ khả năng đổi nhà cung cấp mà không sửa app.

**Đã cân nhắc và loại:** gói miễn phí Gemini (dùng dữ liệu để huấn luyện, vi phạm Nguyên tắc II);
mô hình lớn hơn như Sonnet hay Gemini Flash (vượt ngân sách nhiều lần); tự chạy mô hình mã nguồn mở
(cần GPU, vượt ngân sách và vượt sức vận hành một người); nhà cung cấp AI trong nước (chưa đủ thông
tin công khai về giá và chính sách dữ liệu, có thể xem lại ở đợt sau qua cùng interface).

---

## R2. Interface đổi nhà cung cấp AI

**Quyết định:** backend định nghĩa interface `ScamAnalyzer` (xem `contracts/ai-provider.md`), nhận
`AnalysisInput` (chữ, tuỳ chọn ảnh cho các đợt sau) và trả `AnalyzerVerdict` đã được kiểm tra theo
schema. Mỗi nhà cung cấp là một adapter: `AnthropicAnalyzer`, `GeminiAnalyzer`, `FakeAnalyzer` (cho
test). Adapter được chọn bằng biến môi trường `AI_PROVIDER`.

Prompt, schema JSON và bộ lọc an toàn nằm **ngoài** adapter, dùng chung cho mọi nhà cung cấp, để
kết quả so sánh công bằng.

**Đã cân nhắc và loại:** thư viện gộp nhiều nhà cung cấp (thêm phụ thuộc, khó kiểm soát tính năng
riêng như bộ nhớ đệm hay tắt suy luận); gọi thẳng một nhà cung cấp (vi phạm yêu cầu đổi được).

---

## R3. Kiểm tra cơ bản (không AI) và cách kết hợp

**Quyết định:** một bộ luật tiếng Việt viết bằng TypeScript chạy trên server (`backend/src/rules`),
gồm các nhóm dấu hiệu: giả danh ngân hàng/cơ quan nhà nước, đòi OTP/mật khẩu, hối thúc/đe doạ, yêu
cầu chuyển tiền/đặt cọc, trúng thưởng, việc nhẹ lương cao/nhiệm vụ, link rút gọn hoặc tên miền lạ
trong ngữ cảnh đáng ngờ, câu lệnh chèn nhằm thao túng AI. Mỗi luật có trọng số và lý do dễ hiểu đi
kèm. Luật **không** tra cứu link, số điện thoại hay số tài khoản (ngoài phạm vi).

Luật được dùng trong 3 trường hợp:

1. **Hết lượt đầy đủ (FR-028):** chỉ chạy luật; luật thấy dấu hiệu thì kết quả có `mode = "basic"`,
   luật không thấy gì thì trả `unavailable`.
2. **AI lỗi khi người dùng còn lượt:** nếu luật ra "Nguy hiểm" hoặc "Đáng ngờ" thì trả kết quả cơ
   bản (không trừ lượt); nếu luật không thấy gì thì trả "Chưa thể kiểm tra" (FR-015).
3. **Có AI:** mức cuối cùng = **mức nghiêm trọng hơn** giữa AI và luật (khi luật chạm ngưỡng mạnh).
   Cách này chấp nhận thêm báo nhầm để giảm bỏ sót, đúng Nguyên tắc I.

Chạy trên server (không chạy trên máy) để chỉ có một bản cài đặt, dùng chung với bộ đánh giá, và
cập nhật luật không cần phát hành lại app.

**Đã cân nhắc và loại:** chạy luật trên máy (hai bản cài đặt Dart và TypeScript, khó đo cùng một
bộ mẫu); bỏ luật và chỉ dùng AI (không có đường xuống cấp khi hết hạn mức, vi phạm Nguyên tắc VI).

---

## R4. Lưu hạn mức lượt và ngân sách chung

**Vấn đề:** Cloud Run tắt máy về 0 khi không có truy cập và có thể chạy nhiều bản cùng lúc. Bộ đếm
trong bộ nhớ sẽ mất hoặc lệch, làm hỏng FR-027 (10 lượt/ngày) và FR-029 (hạn mức chi phí chung).
**Vì vậy cần một kho lưu bên ngoài.** Đây là trường hợp "thật sự cần" theo yêu cầu.

**Quyết định:** **Upstash Redis gói miễn phí** (Redis dạng serverless, tính theo lệnh), chỉ lưu:

- `q:{installId}:{YYYY-MM-DD}` → số lượt đầy đủ đã dùng; tự hết hạn sau 48 giờ.
- `b:{YYYY-MM-DD}` → chi phí AI đã dùng trong ngày (đơn vị micro-USD); tự hết hạn sau 48 giờ.

Trừ lượt và cộng chi phí bằng một script Lua để không bị đếm sai khi có nhiều yêu cầu cùng lúc.
Ngày tính theo **giờ máy chủ, múi giờ Asia/Ho_Chi_Minh**, nên đổi giờ trên điện thoại không có tác
dụng. Không lưu nội dung, IP hay định danh phần cứng. Khoảng 3 lệnh mỗi lượt, tức dưới 100.000 lệnh
mỗi tháng, nằm trong gói miễn phí (MUST kiểm tra lại giới hạn gói khi đăng ký).

**Hạn mức chi phí chung:** mặc định **5.500đ/ngày** (≈ 0,21 USD), tức tối đa ≈ 170.000đ/tháng cho
AI. Có thể chỉnh bằng biến môi trường. Khi chạm mức, mọi yêu cầu chuyển sang kiểm tra cơ bản. Ngoài
ra MUST đặt giới hạn chi tiêu và cảnh báo ngân sách 50/80/100% ngay trên bảng điều khiển của nhà
cung cấp AI và Google Cloud.

**Đã cân nhắc và loại:** bộ đếm trong bộ nhớ với một máy luôn bật (tốn khoảng 100.000–150.000đ/tháng
cho máy chạy liên tục, mất dữ liệu khi khởi động lại); PostgreSQL hoặc Firestore (thừa so với nhu
cầu đếm có hạn dùng; Firestore khả thi nhưng không có thao tác tăng-kèm-hạn-dùng gọn như Redis).

---

## R5. Nơi chạy backend

**Quyết định:** **Google Cloud Run**, ảnh Docker, khu vực `asia-southeast1` (Singapore, gần Việt
Nam), số máy tối thiểu 0 và tối đa 2, 512 MiB RAM. Ở mức 30.000 yêu cầu/tháng, mức dùng nằm trong
gói miễn phí hàng tháng của Cloud Run (MUST kiểm tra lại gói miễn phí theo khu vực khi triển khai).
Khoá API lưu trong Secret Manager và được nạp vào biến môi trường lúc chạy.

**Rủi ro:** khởi động nguội mất khoảng 1–3 giây. Vẫn nằm trong SC-004 (10 giây cho tin chữ).

**Đã cân nhắc và loại:** VPS (khoảng 120.000đ/tháng, phải tự vá bảo mật); Fly.io hoặc Render (gói
miễn phí thay đổi thường xuyên).

### Bảng chi phí tháng (tải thiết kế)

| Khoản | Ước tính |
|---|---|
| AI (Haiku 5.5, 30.000 lượt) | ≈ 143.000đ (trần cứng ≈ 170.000đ) |
| Cloud Run | 0đ (gói miễn phí) |
| Upstash Redis | 0đ (gói miễn phí) |
| Secret Manager, Artifact Registry, nhật ký | < 10.000đ |
| **Tổng** | **≈ 150.000đ, trần ≈ 180.000đ < 200.000đ** |

Phí tài khoản nhà phát triển Google Play (25 USD, trả một lần) và Apple (99 USD/năm) không thuộc
chi phí cloud/AI hàng tháng. Phí Apple chỉ phát sinh khi phát hành iOS, không thuộc Đợt 1.

---

## R6. Đọc chữ trong ảnh trên máy (FR-002)

**Quyết định:** dùng **Google ML Kit Text Recognition v2 (bộ chữ Latin)**, chạy hoàn toàn trên máy
qua plugin `google_mlkit_text_recognition`, cho cả Android và iOS.

**Rủi ro chính, cần kiểm chứng sớm:** độ chính xác với dấu tiếng Việt (ơ, ư, ạ, ễ…) chưa được xác
nhận cho ảnh chụp màn hình Zalo/SMS/Messenger. Việc mất dấu ít ảnh hưởng tới việc nhận diện lừa đảo
(AI vẫn hiểu tiếng Việt không dấu), nhưng phải đo.

- **Thử nghiệm sớm:** đo tỷ lệ lỗi ký tự trên ≥ 30 ảnh chụp màn hình mẫu. Chấp nhận nếu tỷ lệ phát
  hiện đúng trên mẫu ảnh không thấp hơn mẫu chữ quá 5 điểm phần trăm.
- **Phương án dự phòng:** Tesseract với dữ liệu ngôn ngữ `vie` (chạy trên máy, làm app nặng thêm
  khoảng 10–15 MB). Trên iOS có thể dùng Apple Vision nếu nó hỗ trợ tiếng Việt ở phiên bản iOS mục
  tiêu (MUST kiểm tra).

**Đã cân nhắc và loại:** gửi ảnh lên AI để đọc (vi phạm FR-002 sau khi làm rõ); dịch vụ đọc chữ
trên cloud (cùng lý do).

---

## R7. Ứng dụng Flutter: chia sẻ vào, đọc to, mã cài đặt

| Nhu cầu | Quyết định | Ghi chú |
|---|---|---|
| Nhận chữ/ảnh chia sẻ từ app khác (FR-003) | `receive_sharing_intent` (Android intent filter; iOS Share Extension) | iOS cần thêm target Share Extension; Đợt 1 thử trên Android, giữ cấu hình iOS biên dịch được |
| Đọc to (FR-017) | `flutter_tts` với ngôn ngữ `vi-VN` | Kiểm tra `isLanguageAvailable("vi-VN")`; không có thì hiện hướng dẫn cài giọng đọc |
| Chọn ảnh (FR-002) | `image_picker` (thư viện ảnh) | Android 13+ dùng bộ chọn ảnh hệ thống, không cần quyền đọc toàn bộ bộ nhớ |
| Mã cài đặt ẩn danh | UUID v4 sinh lần đầu mở app, lưu bằng `shared_preferences` | Mất khi cài lại, đúng với phần làm rõ; không phải bí mật |
| Gọi API | `dio` có thời gian chờ 20 giây, không tự thử lại | Thử lại do người dùng bấm "Thử lại" |
| Quản lý trạng thái | `flutter_riverpod` | Đủ đơn giản, dễ test |
| Giao diện | Material 3, cỡ chữ cơ bản 20sp, tôn trọng cỡ chữ hệ thống, chỉ hướng dọc | Theo FR-020 |

**Không lưu nội dung trên máy (FR-024):** nội dung và kết quả chỉ nằm trong trạng thái của màn hình,
bị xoá khi rời màn hình. Ảnh đã chọn chỉ đọc từ đường dẫn tạm và không sao chép vào bộ nhớ app.
Không dùng thư viện lưu tạm phản hồi HTTP.

---

## R8. Kiểm thử, đánh giá và CI

- **Backend:** Jest (unit) và Supertest (e2e) với `FakeAnalyzer` và Redis giả lập, nên không cần
  mạng và không tốn tiền (Nguyên tắc IV).
- **App:** `flutter_test` cho widget test. Khả năng tiếp cận được kiểm bằng
  `meetsGuideline(androidTapTargetGuideline | iOSTapTargetGuideline | textContrastGuideline |
  labeledTapTargetGuideline)`, tương đương vai trò của axe trong Hiến pháp Nguyên tắc III. Có thêm
  test với `textScaler` 2.0 để bảo đảm không bị cắt chữ.
- **Kiểm tra quyền riêng tư (SC-006):** test e2e gửi một chuỗi đánh dấu ngẫu nhiên rồi tìm trong
  toàn bộ log đã ghi và trong Redis giả lập; thấy chuỗi đó thì test thất bại.
- **Lọc khẳng định an toàn (FR-014):** test với danh sách cụm từ cấm và biến thể (viết hoa, không
  dấu, chèn khoảng trắng).
- **Đánh giá độ chính xác (FR-031–033):** script `npm run eval` chạy bộ mẫu ở hai chế độ, `basic`
  (luật) và `full` (AI thật), rồi ghi `docs/danh-gia.md` và `eval/results/latest.json`.
  - Trong CI, mọi pull request chạy chế độ `basic` (miễn phí). Pull request đụng tới
    `backend/src/{analysis,rules,safety}` hoặc `eval/` còn chạy chế độ `full` với khoá lưu trong
    GitHub Secrets, tốn khoảng 1.500–4.000đ mỗi lần.
  - Kết quả thấp hơn mốc trong `eval/baseline.json` quá 2 điểm phần trăm thì CI thất bại.
- **Mẫu ảnh:** chữ đọc từ ảnh được tạo một lần bằng test tích hợp Flutter trên máy ảo Android và
  lưu thành `eval/dataset/v1/ocr/*.txt`. Phần đánh giá phát hiện đọc các file chữ này. Độ chính xác
  đọc ảnh được đo riêng (R6) và tạo lại khi đổi thư viện đọc chữ.
- **GitHub Actions:** `backend-ci.yml` (lint, kiểm tra kiểu, test, build Docker), `app-ci.yml`
  (`flutter analyze`, `flutter test`, build APK debug), `secret-scan.yml` (gitleaks), `eval.yml`
  (như trên).

---

## R9. Ghi nhật ký và theo dõi

**Quyết định:** NestJS ghi log JSON ra stdout (Cloud Logging) qua một interceptor riêng. Log chỉ
gồm các trường trong danh sách cho phép: thời điểm, mã yêu cầu ngẫu nhiên, loại đầu vào, chế độ,
mức kết quả, độ trễ, số token, mã lỗi. Thân yêu cầu và phản hồi **không bao giờ** được ghi. Lỗi từ
SDK của nhà cung cấp AI được làm sạch trước khi ghi (chỉ giữ mã HTTP và loại lỗi). Đợt 1 không dùng
Sentry hay công cụ theo dõi lỗi bên thứ ba.

---

## Nguồn

- [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)
- [Gemini API – Data logging and sharing](https://ai.google.dev/gemini-api/docs/logs-policy)
- [Gemini API – Abuse monitoring](https://ai.google.dev/gemini-api/docs/abuse-monitoring)
- [OpenAI API pricing](https://developers.openai.com/api/docs/pricing)
- [OpenAI – Your data](https://developers.openai.com/api/docs/guides/your-data)
- [Claude API pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- [Claude API and data retention](https://platform.claude.com/docs/en/build-with-claude/api-and-data-retention)
- [Anthropic Privacy – Is my data used for model training](https://privacy.claude.com/en/articles/7996866-is-my-data-used-for-model-training)
