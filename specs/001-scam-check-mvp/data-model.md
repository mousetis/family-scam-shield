# Data Model: Kiểm tra nội dung nghi lừa đảo (Đợt 1)

**Feature**: `001-scam-check-mvp` | **Ngày**: 2026-12-10

Nguyên tắc chung: chỉ **QuotaCounter** và **DailyBudget** được lưu bền vững (trong Redis, tự hết hạn
sau 48 giờ). Mọi thực thể chứa nội dung người dùng chỉ tồn tại trong bộ nhớ, trong thời gian xử lý
một yêu cầu (Hiến pháp Nguyên tắc II, FR-024).

## Kiểu liệt kê

| Kiểu | Giá trị | Ghi chú |
|---|---|---|
| `RiskLevel` | `danger` ("Nguy hiểm"), `suspicious` ("Đáng ngờ"), `no_sign` ("Chưa thấy dấu hiệu") | Không có giá trị nào mang nghĩa an toàn (FR-010) |
| `CheckStatus` | `ok`, `unavailable` ("Chưa thể kiểm tra"), `rejected` | `rejected` dùng khi đầu vào không hợp lệ, không trừ lượt |
| `CheckMode` | `full` (có AI, có thể kết hợp luật), `basic` (chỉ luật) | `basic` hiện nhãn "Kết quả kiểm tra cơ bản" |
| `InputType` | `text`, `image_ocr` | `image_ocr`: chữ đọc từ ảnh trên máy; ảnh không được gửi |
| `ScamCategory` | `bank_impersonation`, `authority_impersonation`, `prize`, `job_task`, `investment_crypto`, `relative_impersonation`, `delivery`, `online_loan`, `romance`, `other` | Dùng cho bộ mẫu và báo cáo theo loại |

## CheckRequest (chỉ trong bộ nhớ)

| Trường | Kiểu | Ràng buộc |
|---|---|---|
| `text` | string | Sau khi bỏ khoảng trắng hai đầu: 1–5.000 ký tự; với `image_ocr` cần ≥ 10 ký tự chữ/số (FR-002a) |
| `inputType` | `InputType` | Bắt buộc |
| `installId` | string (UUID v4, từ header `X-Install-Id`) | Bắt buộc, đúng định dạng UUID v4 |

Quá 5.000 ký tự thì app chặn trước khi gửi và hiện thông báo, server trả `rejected`. Không có cắt
ngầm (xem Edge Cases trong spec).

## AnalyzerVerdict (đầu ra của mô hình AI, chỉ trong bộ nhớ)

| Trường | Kiểu | Ràng buộc |
|---|---|---|
| `level` | `RiskLevel` | Bắt buộc |
| `category` | `ScamCategory` \| null | |
| `reasons` | string[] | 1–3 phần tử, mỗi phần tử ≤ 160 ký tự, tiếng Việt |
| `actions` | string[] | 1–3 phần tử, mỗi phần tử ≤ 160 ký tự |
| `confidence` | `low` \| `medium` \| `high` | `low` với `no_sign` → nếu luật ra `danger`/`suspicious` thì dùng mức của luật (`mode = basic`), ngược lại `status = unavailable` (FR-015); không trừ lượt nhưng vẫn cộng chi phí AI vào ngân sách |

Kiểm tra bằng JSON schema (structured outputs) và kiểm tra lại ở server. Sai schema thì coi như AI lỗi.

## RuleFinding (chỉ trong bộ nhớ)

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `ruleId` | string | Ví dụ `otp_request`, `urgency_threat`, `prompt_injection` |
| `weight` | số 0–1 | |
| `reason` | string | Lý do dễ hiểu có sẵn |
| `action` | string | Việc nên làm có sẵn |

`RuleScore = 1 − Π(1 − weight)`. Ngưỡng ban đầu: ≥ 0,7 → `danger`, ≥ 0,35 → `suspicious`, còn lại
→ **`none`** (không đủ căn cứ). Luật **không bao giờ** tự sinh ra `no_sign`; chỉ AI mới được trả
`no_sign`. Ngưỡng được hiệu chỉnh bằng bộ mẫu.

## CheckResult (phản hồi gửi app, chỉ trong bộ nhớ)

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `status` | `CheckStatus` | |
| `level` | `RiskLevel` | Chỉ có khi `status = ok` |
| `mode` | `CheckMode` | Chỉ có khi `status = ok` |
| `reasons` | string[] (1–3) | Đã qua bộ lọc an toàn |
| `actions` | string[] (1–3) | Đã qua bộ lọc an toàn |
| `caution` | string | Lời nhắc cảnh giác cố định; bắt buộc khi `level = no_sign` hoặc `status = unavailable` (FR-013) |
| `quota` | `QuotaInfo` | Luôn có |
| `message` | string | Có khi `status = rejected` hoặc `unavailable` |

**Bộ lọc an toàn (FR-014):** mọi chuỗi trong `reasons`, `actions` và `message` đi qua `SafetyGuard`.
Bộ lọc chuẩn hoá chuỗi (chữ thường, bỏ dấu, gộp khoảng trắng) rồi so với danh sách cụm cấm ("an
toàn", "đáng tin cậy", "không phải lừa đảo", "hợp lệ", "yên tâm", "không có gì đáng lo"...). Chuỗi
trúng bị thay bằng câu thay thế có sẵn. Ngoại lệ: các câu cố định đã được duyệt trong mã (ví dụ
"Không chia sẻ mã OTP") nằm trong danh sách cho phép.

### Quy tắc kết hợp và chuyển trạng thái

```text
Hết lượt HOẶC hết ngân sách chung ──► luật ──┬─ danger/suspicious ──► status=ok, mode=basic (không trừ lượt)
                                            └─ none ──► status=unavailable, message=BASIC_INCONCLUSIVE (không trừ lượt)
Còn lượt ──► AI ──┬─ thành công ──► level = max(AI, luật nếu RuleScore ≥ 0,7)
                 │                   status=ok, mode=full, TRỪ 1 lượt, cộng chi phí
                 │                   (ngoại lệ: AI no_sign + confidence low → xem AnalyzerVerdict.confidence)
                 └─ lỗi/timeout/sai schema ──┬─ luật danger/suspicious ──► status=ok, mode=basic (không trừ)
                                             └─ luật none ──► status=unavailable (không trừ)
```

Chế độ `basic` không bao giờ trả `level = no_sign`.

Thứ tự mức nghiêm trọng: `danger` > `suspicious` > `no_sign`.

## QuotaInfo

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `fullRemaining` | int 0–10 | Số lượt đầy đủ còn lại hôm nay |
| `fullLimit` | int | Mặc định 10 (`QUOTA_DAILY_FULL`) |
| `resetsAt` | chuỗi thời gian ISO-8601 | 00:00 ngày kế tiếp, giờ Asia/Ho_Chi_Minh |

## QuotaCounter (Redis, lưu bền vững)

| Khoá | Giá trị | Hết hạn |
|---|---|---|
| `q:{installId}:{YYYY-MM-DD}` | số nguyên, số lượt đầy đủ đã dùng | 48 giờ |

Ngày tính theo giờ máy chủ, múi giờ Asia/Ho_Chi_Minh. Không lưu kèm IP, thiết bị hay nội dung.

## DailyBudget (Redis, lưu bền vững)

| Khoá | Giá trị | Hết hạn |
|---|---|---|
| `b:{YYYY-MM-DD}` | số nguyên, chi phí AI đã dùng trong ngày (micro-USD) | 48 giờ |

Chi phí lấy từ số token thực tế trong phản hồi của nhà cung cấp, nhân với bảng giá trong cấu hình.
Trước khi gọi AI, nếu chi phí đã dùng + chi phí ước tính cho trường hợp xấu nhất > `BUDGET_DAILY_MICRO_USD`
thì chuyển sang `basic`.

## EvalSample (bộ mẫu, lưu trong repo)

File `eval/dataset/v1/samples.jsonl`, mỗi dòng là một mẫu:

| Trường | Kiểu | Ràng buộc |
|---|---|---|
| `id` | string | Duy nhất, ví dụ `s-0001` |
| `label` | `scam` \| `normal` | |
| `category` | `ScamCategory` \| null | Bắt buộc khi `label = scam` |
| `inputType` | `InputType` | |
| `text` | string | Đã ẩn danh; với `image_ocr` là chữ lấy từ `ocr/{id}.txt` |
| `imagePath` | string \| null | `images/{id}.png`, chỉ với mẫu ảnh |
| `source` | string | Nguồn tham khảo (bài báo, cảnh báo ngân hàng) hoặc "tự soạn" |
| `notes` | string \| null | |

Ràng buộc của cả bộ: ≥ 150 mẫu `scam`, ≥ 150 mẫu `normal`, mỗi `ScamCategory` (trừ `other`) có
≥ 10 mẫu, ≥ 30 mẫu ảnh. Một script kiểm tra ẩn danh tìm số điện thoại thật, số tài khoản và tên miền
thật chưa thay thế (mẫu phải dùng các giá trị giả như `09xx xxx xxx`, `example-bank.vn`).

## EvalReport (lưu trong repo)

File `eval/results/latest.json` và `docs/danh-gia.md`:

| Trường | Ghi chú |
|---|---|
| `datasetVersion`, `runAt`, `mode`, `provider`, `model` | |
| `overall` và `byCategory[]` | `n`, `detectionRate` (recall), `missRate`, `falseAlarmRate` (bình thường → danger), `normalSuspiciousRate`, `precision`, `f1`, `unavailableCount`, `scamUnavailableRate` (tin lừa đảo nhận `unavailable` / số tin lừa đảo), `normalUnavailableRate` (tin bình thường nhận `unavailable` / số tin bình thường) || `costMicroUsd` | Tổng chi phí của lần chạy |

Định nghĩa các chỉ số theo FR-032. Mốc so sánh lưu ở `eval/baseline.json`.
