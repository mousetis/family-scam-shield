import { RiskLevel } from './types';

/** Thứ tự nghiêm trọng: danger > suspicious > no_sign (data-model.md "Quy tắc kết hợp"). */
const SEVERITY_RANK: Record<RiskLevel, number> = {
  no_sign: 0,
  suspicious: 1,
  danger: 2,
};

export function severityRank(level: RiskLevel): number {
  return SEVERITY_RANK[level];
}

/**
 * Trả mức nghiêm trọng nhất trong các mức đã cho; bỏ qua `undefined` (ví dụ luật không đủ căn cứ).
 * Không có mức nào thì trả `undefined`, KHÔNG BAO GIỜ tự suy ra `no_sign`.
 */
export function maxSeverity(...levels: (RiskLevel | undefined)[]): RiskLevel | undefined {
  let worst: RiskLevel | undefined;
  for (const level of levels) {
    if (level === undefined) continue;
    if (worst === undefined || SEVERITY_RANK[level] > SEVERITY_RANK[worst]) {
      worst = level;
    }
  }
  return worst;
}
