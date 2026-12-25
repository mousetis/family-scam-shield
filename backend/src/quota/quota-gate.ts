import { QuotaInfo } from '../common/types';

/**
 * Cổng hạn mức mà CheckService dùng (data-model.md QuotaCounter, DailyBudget).
 * US1 dùng FixedQuotaGate; US4 (T058–T060) thay bằng bản dùng Redis + script Lua.
 */
export interface QuotaGate {
  /** Còn lượt đầy đủ VÀ ngân sách chung đủ cho chi phí xấu nhất của lần gọi AI này. */
  canUseFull(installId: string, estimatedCostMicroUsd: number): Promise<boolean>;
  /** Trừ 1 lượt đầy đủ; chỉ gọi khi AI cho kết quả dùng được. */
  consumeFull(installId: string): Promise<void>;
  /** Cộng chi phí AI thực tế vào ngân sách chung, kể cả khi không trừ lượt. */
  addCost(costMicroUsd: number): Promise<void>;
  info(installId: string): Promise<QuotaInfo>;
}

export const QUOTA_GATE = Symbol('QUOTA_GATE');

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/** 00:00 ngày kế tiếp theo giờ Asia/Ho_Chi_Minh (UTC+7, không đổi giờ mùa hè). */
export function nextVietnamMidnight(now: Date): string {
  const vn = new Date(now.getTime() + VN_OFFSET_MS);
  vn.setUTCDate(vn.getUTCDate() + 1);
  return `${vn.toISOString().slice(0, 10)}T00:00:00+07:00`;
}

/**
 * Giá trị tạm cho US1: luôn cho dùng AI và báo đủ lượt. KHÔNG được triển khai công khai với cổng
 * này vì chưa có trần chi phí (Hiến pháp Nguyên tắc VI; tasks.md checkpoint US1).
 */
export class FixedQuotaGate implements QuotaGate {
  constructor(
    private readonly fullLimit: number,
    private readonly now: () => Date = () => new Date(),
  ) {}

  canUseFull(installId: string, estimatedCostMicroUsd: number): Promise<boolean> {
    void installId;
    void estimatedCostMicroUsd;
    return Promise.resolve(true);
  }

  consumeFull(): Promise<void> {
    return Promise.resolve();
  }

  addCost(): Promise<void> {
    return Promise.resolve();
  }

  info(installId: string): Promise<QuotaInfo> {
    void installId;
    return Promise.resolve({
      fullRemaining: this.fullLimit,
      fullLimit: this.fullLimit,
      resetsAt: nextVietnamMidnight(this.now()),
    });
  }
}
