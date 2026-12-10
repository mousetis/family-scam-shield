/**
 * Kiểu dùng chung theo specs/001-scam-check-mvp/data-model.md.
 * Không có giá trị nào mang nghĩa "an toàn" (FR-010, Hiến pháp Nguyên tắc I).
 */

export const RISK_LEVELS = ['danger', 'suspicious', 'no_sign'] as const;
export type RiskLevel = (typeof RISK_LEVELS)[number];

export const CHECK_STATUSES = ['ok', 'unavailable', 'rejected'] as const;
export type CheckStatus = (typeof CHECK_STATUSES)[number];

export const CHECK_MODES = ['full', 'basic'] as const;
export type CheckMode = (typeof CHECK_MODES)[number];

export const INPUT_TYPES = ['text', 'image_ocr'] as const;
export type InputType = (typeof INPUT_TYPES)[number];

export const SCAM_CATEGORIES = [
  'bank_impersonation',
  'authority_impersonation',
  'prize',
  'job_task',
  'investment_crypto',
  'relative_impersonation',
  'delivery',
  'online_loan',
  'romance',
  'other',
] as const;
export type ScamCategory = (typeof SCAM_CATEGORIES)[number];

export const CONFIDENCE_LEVELS = ['low', 'medium', 'high'] as const;
export type Confidence = (typeof CONFIDENCE_LEVELS)[number];

/** Mức do bộ luật trả ra. Luật không bao giờ trả `no_sign`, chỉ `none` (không đủ căn cứ). */
export type RuleLevel = 'danger' | 'suspicious' | 'none';

export interface QuotaInfo {
  /** Số lượt đầy đủ còn lại hôm nay, 0–fullLimit. */
  fullRemaining: number;
  fullLimit: number;
  /** ISO-8601, 00:00 ngày kế tiếp giờ Asia/Ho_Chi_Minh. */
  resetsAt: string;
}

/** Phản hồi gửi app. Chỉ tồn tại trong bộ nhớ. */
export interface CheckResult {
  status: CheckStatus;
  /** Chỉ có khi status = ok. */
  level?: RiskLevel;
  /** Chỉ có khi status = ok. */
  mode?: CheckMode;
  /** 1–3 phần tử, đã qua SafetyGuard. */
  reasons?: string[];
  /** 1–3 phần tử, đã qua SafetyGuard. */
  actions?: string[];
  /** Bắt buộc khi level = no_sign hoặc status = unavailable (FR-013). */
  caution?: string;
  /** Có khi status = rejected hoặc unavailable. */
  message?: string;
  quota: QuotaInfo;
}

/** Đầu ra của mô hình AI. Chỉ tồn tại trong bộ nhớ. */
export interface AnalyzerVerdict {
  level: RiskLevel;
  category: ScamCategory | null;
  /** 1–3 phần tử, mỗi phần tử ≤ 160 ký tự. */
  reasons: string[];
  /** 1–3 phần tử, mỗi phần tử ≤ 160 ký tự. */
  actions: string[];
  confidence: Confidence;
}

/** Một luật khớp với nội dung. Chỉ tồn tại trong bộ nhớ. */
export interface RuleFinding {
  ruleId: string;
  /** 0–1. */
  weight: number;
  reason: string;
  action: string;
}
