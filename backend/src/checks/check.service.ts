import { Inject, Injectable } from '@nestjs/common';
import { SCAM_ANALYZER } from '../analysis/scam-analyzer';
import type { ScamAnalyzer } from '../analysis/scam-analyzer';
import {
  BASIC_INCONCLUSIVE,
  CAUTION_TEXT,
  REJECTED_MESSAGES,
  UNAVAILABLE_MESSAGE,
} from '../common/messages.vi';
import { maxSeverity } from '../common/severity';
import { CheckMode, CheckResult, InputType, RiskLevel } from '../common/types';
import { RequestLogContext } from '../logging/request-log-context';
import { QUOTA_GATE } from '../quota/quota-gate';
import type { QuotaGate } from '../quota/quota-gate';
import { RuleEngine, RuleEvaluation } from '../rules/rule-engine';
import { SafetyGuard } from '../safety/safety-guard';

/** data-model.md CheckRequest. Chỉ tồn tại trong bộ nhớ. */
export interface CheckInput {
  text: string;
  inputType: InputType;
  installId: string;
}

export interface CheckServiceOptions {
  /** AI_TIMEOUT_MS. */
  timeoutMs: number;
}

export const CHECK_OPTIONS = Symbol('CHECK_OPTIONS');

export const MAX_TEXT_LENGTH = 5000;
/** FR-002a: chữ đọc từ ảnh cần ít nhất 10 chữ cái/chữ số. */
export const MIN_OCR_ALNUM = 10;
const MAX_ITEMS = 3;

type Draft =
  | { status: 'ok'; level: RiskLevel; mode: CheckMode; reasons: string[]; actions: string[] }
  | { status: 'unavailable'; message: string }
  | { status: 'rejected'; message: string };

const unique = (items: string[]): string[] => [...new Set(items)];

/**
 * Điều phối một lần kiểm tra theo "Quy tắc kết hợp và chuyển trạng thái" (data-model.md):
 * kiểm tra đầu vào → luật → (AI nếu còn lượt) → kết hợp → SafetyGuard → caution.
 * Không lưu, không ghi log nội dung (Hiến pháp Nguyên tắc II).
 */
@Injectable()
export class CheckService {
  constructor(
    @Inject(SCAM_ANALYZER) private readonly analyzer: ScamAnalyzer,
    @Inject(QUOTA_GATE) private readonly quota: QuotaGate,
    private readonly guard: SafetyGuard,
    private readonly rules: RuleEngine,
    @Inject(CHECK_OPTIONS) private readonly options: CheckServiceOptions,
  ) {}

  async check(input: CheckInput): Promise<CheckResult> {
    RequestLogContext.set({ inputType: input.inputType });
    const draft = await this.decide(input);
    const result = await this.finalize(draft, input.installId);
    RequestLogContext.set({
      status: result.status,
      ...(result.mode ? { mode: result.mode } : {}),
      ...(result.level ? { riskLevel: result.level } : {}),
    });
    return result;
  }

  private async decide(input: CheckInput): Promise<Draft> {
    const rejection = validate(input);
    if (rejection) return { status: 'rejected', message: rejection };

    const text = input.text.trim();
    const rules = this.rules.evaluate(text);
    const analysisInput = { text, inputType: input.inputType };

    const allowed = await this.quota.canUseFull(
      input.installId,
      this.analyzer.estimateMaxCostMicroUsd(analysisInput),
    );
    if (!allowed) {
      // Hết lượt hoặc hết ngân sách: không gửi nội dung tới AI.
      return this.basicOr(rules, BASIC_INCONCLUSIVE);
    }

    RequestLogContext.set({ provider: this.analyzer.providerId });
    const outcome = await this.analyzer.analyze(analysisInput, {
      timeoutMs: this.options.timeoutMs,
    });
    if (outcome.costMicroUsd !== undefined) await this.quota.addCost(outcome.costMicroUsd);

    if (outcome.kind === 'error') {
      RequestLogContext.set({ errorCode: outcome.reason });
      return this.basicOr(rules, UNAVAILABLE_MESSAGE);
    }

    const { verdict } = outcome;
    if (verdict.level === 'no_sign' && verdict.confidence === 'low') {
      // AI không đủ căn cứ: không được tự hạ xuống "Chưa thấy dấu hiệu" (FR-015).
      return this.basicOr(rules, UNAVAILABLE_MESSAGE);
    }

    const strongRules = rules.level === 'danger' ? 'danger' : undefined;
    const level = maxSeverity(verdict.level, strongRules) ?? verdict.level;
    const raisedByRules = level !== verdict.level;
    const ruleReasons = rules.findings.map((f) => f.reason);
    const ruleActions = rules.findings.map((f) => f.action);
    await this.quota.consumeFull(input.installId);
    return {
      status: 'ok',
      level,
      mode: 'full',
      // Mức do luật nâng lên thì lý do của luật đứng trước để giải thích mức đó.
      reasons: raisedByRules
        ? unique([...ruleReasons, ...verdict.reasons])
        : unique([...verdict.reasons, ...(strongRules ? ruleReasons : [])]),
      actions: raisedByRules
        ? unique([...ruleActions, ...verdict.actions])
        : unique([...verdict.actions, ...(strongRules ? ruleActions : [])]),
    };
  }

  /** Kết quả chỉ dựa vào luật; luật `none` thì không kết luận. Không bao giờ trả `no_sign`. */
  private basicOr(rules: RuleEvaluation, inconclusiveMessage: string): Draft {
    if (rules.level === 'none') return { status: 'unavailable', message: inconclusiveMessage };
    return {
      status: 'ok',
      level: rules.level,
      mode: 'basic',
      reasons: unique(rules.findings.map((f) => f.reason)),
      actions: unique(rules.findings.map((f) => f.action)),
    };
  }

  private async finalize(draft: Draft, installId: string): Promise<CheckResult> {
    const quota = await this.quota.info(installId);
    if (draft.status !== 'ok') {
      return {
        status: draft.status,
        message: this.guard.sanitize(draft.message, 'message'),
        ...(draft.status === 'unavailable' ? { caution: CAUTION_TEXT } : {}),
        quota,
      };
    }
    return {
      status: 'ok',
      level: draft.level,
      mode: draft.mode,
      reasons: this.guard.sanitizeList(draft.reasons, 'reason').slice(0, MAX_ITEMS),
      actions: this.guard.sanitizeList(draft.actions, 'action').slice(0, MAX_ITEMS),
      ...(draft.level === 'no_sign' ? { caution: CAUTION_TEXT } : {}),
      quota,
    };
  }
}

/** data-model.md CheckRequest.text. Trả thông báo `rejected`, hoặc `undefined` nếu hợp lệ. */
function validate(input: CheckInput): string | undefined {
  const text = input.text.trim();
  if (text.length === 0) return REJECTED_MESSAGES.empty;
  if (text.length > MAX_TEXT_LENGTH) return REJECTED_MESSAGES.tooLong;
  if (input.inputType === 'image_ocr') {
    const alnum = text.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
    if (alnum < MIN_OCR_ALNUM) return REJECTED_MESSAGES.ocrUnreadable;
  }
  return undefined;
}
