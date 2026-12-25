import { RuleFinding, RuleLevel } from '../common/types';
import { normalizeVi } from '../safety/safety-guard';
import { RuleDefinition, RULES } from './rules';

/** Ngưỡng ban đầu (data-model.md RuleFinding), hiệu chỉnh bằng bộ mẫu. */
export const DANGER_THRESHOLD = 0.7;
export const SUSPICIOUS_THRESHOLD = 0.35;

/** RuleScore = 1 − Π(1 − weight). */
export function ruleScore(weights: readonly number[]): number {
  return 1 - weights.reduce((product, w) => product * (1 - w), 1);
}

/** Luật không bao giờ trả `no_sign`: dưới ngưỡng là `none` (không đủ căn cứ). */
export function levelForScore(
  score: number,
  dangerThreshold = DANGER_THRESHOLD,
  suspiciousThreshold = SUSPICIOUS_THRESHOLD,
): RuleLevel {
  if (score >= dangerThreshold) return 'danger';
  if (score >= suspiciousThreshold) return 'suspicious';
  return 'none';
}

export interface RuleEvaluation {
  /** Sắp theo trọng số giảm dần. */
  findings: RuleFinding[];
  score: number;
  level: RuleLevel;
}

export interface RuleEngineOptions {
  rules?: readonly RuleDefinition[];
  dangerThreshold?: number;
  suspiciousThreshold?: number;
}

/** Chạy bộ luật trên một đoạn chữ. Không giữ lại nội dung, không ghi log. */
export class RuleEngine {
  private readonly rules: readonly RuleDefinition[];
  private readonly dangerThreshold: number;
  private readonly suspiciousThreshold: number;

  constructor(options: RuleEngineOptions = {}) {
    this.rules = options.rules ?? RULES;
    this.dangerThreshold = options.dangerThreshold ?? DANGER_THRESHOLD;
    this.suspiciousThreshold = options.suspiciousThreshold ?? SUSPICIOUS_THRESHOLD;
  }

  evaluate(text: string): RuleEvaluation {
    const input = { normalized: normalizeVi(text), lower: text.toLowerCase() };
    const findings: RuleFinding[] = this.rules
      .filter((rule) => rule.matches(input))
      .map(({ id, weight, reason, action }) => ({ ruleId: id, weight, reason, action }))
      .sort((a, b) => b.weight - a.weight);
    const score = ruleScore(findings.map((f) => f.weight));
    return {
      findings,
      score,
      level: levelForScore(score, this.dangerThreshold, this.suspiciousThreshold),
    };
  }
}
