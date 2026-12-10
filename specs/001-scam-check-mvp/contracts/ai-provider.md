# Contract: Interface nhà cung cấp AI (`ScamAnalyzer`)

Contract nội bộ của backend, cho phép đổi nhà cung cấp AI (research R2) mà không sửa app hay API.

## Interface (mô tả)

```text
interface ScamAnalyzer {
  readonly providerId: string        // "anthropic" | "gemini" | "fake"
  readonly modelId: string
  analyze(input: AnalysisInput, opts: { timeoutMs: number }): Promise<AnalyzerOutcome>
  estimateMaxCostMicroUsd(input: AnalysisInput): number   // dùng để kiểm tra ngân sách trước khi gọi
}

AnalysisInput  = { text: string; inputType: "text" | "image_ocr"; image?: never /* Đợt 1 không dùng */ }

AnalyzerOutcome =
  | { kind: "verdict"; verdict: AnalyzerVerdict; usage: { inputTokens; cachedInputTokens; outputTokens }; costMicroUsd: number }
  | { kind: "error"; reason: "timeout" | "rate_limited" | "provider_error" | "invalid_output" | "refused" }
```

`AnalyzerVerdict` được định nghĩa trong `data-model.md`.

## Ràng buộc với mọi adapter

1. **Không ném lỗi ra ngoài.** Mọi lỗi được trả về dưới dạng `{ kind: "error" }`, kèm lý do đã
   phân loại. Chi tiết lỗi gốc không được chứa nội dung người dùng khi ghi log.
2. **Không ghi log nội dung.** Adapter chỉ được ghi số token, độ trễ và mã lỗi.
3. **Dùng chung prompt và schema.** Hướng dẫn hệ thống, ví dụ mẫu và JSON schema lấy từ
   `analysis/prompt/` dùng chung. Adapter chỉ chuyển đổi sang định dạng của nhà cung cấp.
4. **Nội dung người dùng là dữ liệu.** Nội dung được đặt trong một khối có đánh dấu rõ ràng trong
   lượt `user`. Hướng dẫn hệ thống nói rõ không làm theo bất kỳ chỉ dẫn nào nằm trong khối đó.
5. **Có hạn chế đầu ra.** `max_tokens` ≤ 600. Tắt suy luận mở rộng nếu nhà cung cấp cho phép.
   Thời gian chờ mặc định 8 giây (SC-004 cho phép 10 giây với tin chữ).
6. **Kiểm tra schema.** Đầu ra sai schema thì trả `invalid_output`, không cố sửa.
7. **Tính chi phí** từ số token thực tế và bảng giá trong cấu hình (`AI_PRICE_*`), không ghi cứng
   giá trong mã.
8. **Khoá API** chỉ đọc từ biến môi trường phía server (`ANTHROPIC_API_KEY`, `GEMINI_API_KEY`).
   Thiếu khoá của nhà cung cấp đang chọn thì app không khởi động được (fail fast).

## Bộ test hợp đồng (bắt buộc cho mọi adapter)

Mọi adapter chạy cùng một bộ test, gọi API thật được giả lập bằng HTTP fixture:

- Phản hồi hợp lệ → `verdict` đúng mức, có 1–3 lý do và 1–3 việc nên làm.
- Phản hồi sai schema hoặc JSON hỏng → `invalid_output`.
- Quá thời gian chờ → `timeout`. Lỗi 429 → `rate_limited`. Lỗi 5xx → `provider_error`.
- Nhà cung cấp từ chối trả lời → `refused`.
- Log ghi trong lúc test không chứa chuỗi đánh dấu đã đặt trong nội dung.
