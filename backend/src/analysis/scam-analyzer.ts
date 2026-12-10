import { AnalyzerVerdict, InputType } from '../common/types';

/**
 * Interface nhà cung cấp AI (specs/001-scam-check-mvp/contracts/ai-provider.md).
 * Đổi nhà cung cấp chỉ cần thêm adapter mới, không sửa app hay API.
 */

export interface AnalysisInput {
  text: string;
  inputType: InputType;
  /** Đợt 1 không gửi ảnh: ảnh được đọc chữ trên máy. */
  image?: never;
}

export interface TokenUsage {
  inputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
}

export const ANALYZER_ERROR_REASONS = [
  'timeout',
  'rate_limited',
  'provider_error',
  'invalid_output',
  'refused',
] as const;
export type AnalyzerErrorReason = (typeof ANALYZER_ERROR_REASONS)[number];

export type AnalyzerOutcome =
  | {
      kind: 'verdict';
      verdict: AnalyzerVerdict;
      usage: TokenUsage;
      /** Chi phí thực tế tính từ `usage` và bảng giá AI_PRICE_*. */
      costMicroUsd: number;
    }
  | {
      kind: 'error';
      reason: AnalyzerErrorReason;
      /** Chi phí đã phát sinh dù lỗi (ví dụ đầu ra sai schema), nếu nhà cung cấp báo. */
      costMicroUsd?: number;
    };

export interface AnalyzeOptions {
  timeoutMs: number;
}

/**
 * Ràng buộc với mọi adapter (contracts/ai-provider.md):
 * 1. Không ném lỗi ra ngoài: mọi lỗi trả về `{ kind: 'error' }` đã phân loại.
 * 2. Không ghi log nội dung; chỉ số token, độ trễ, mã lỗi.
 * 3. Dùng chung prompt và schema trong `analysis/prompt/`.
 * 4. Nội dung người dùng là dữ liệu, đặt trong khối có đánh dấu.
 * 5. `max_tokens` ≤ 600, tắt suy luận mở rộng nếu được.
 * 6. Đầu ra sai schema → `invalid_output`, không cố sửa.
 * 7. Chi phí tính từ token thực tế và cấu hình, không ghi cứng giá.
 * 8. Khoá API chỉ đọc từ biến môi trường phía server.
 */
export interface ScamAnalyzer {
  /** "anthropic" | "gemini" | "fake" */
  readonly providerId: string;
  readonly modelId: string;
  analyze(input: AnalysisInput, opts: AnalyzeOptions): Promise<AnalyzerOutcome>;
  /** Chi phí xấu nhất của một lần gọi, dùng để kiểm tra ngân sách trước khi gọi. */
  estimateMaxCostMicroUsd(input: AnalysisInput): number;
}

/** Token DI cho adapter đang dùng. */
export const SCAM_ANALYZER = Symbol('SCAM_ANALYZER');
