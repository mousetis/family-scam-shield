import { AnalyzerVerdict, CheckResult, QuotaInfo, RiskLevel } from '../../src/common/types';
import {
  BASIC_INCONCLUSIVE,
  CAUTION_TEXT,
  REJECTED_MESSAGES,
  SAFETY_REPLACEMENTS,
  UNAVAILABLE_MESSAGE,
} from '../../src/common/messages.vi';
import {
  AnalysisInput,
  AnalyzerErrorReason,
  AnalyzerOutcome,
  ScamAnalyzer,
} from '../../src/analysis/scam-analyzer';
import { CheckService } from '../../src/checks/check.service';
import { FixedQuotaGate, QuotaGate } from '../../src/quota/quota-gate';
import { RuleEngine } from '../../src/rules/rule-engine';
import { SafetyGuard } from '../../src/safety/safety-guard';

/**
 * T033: CheckService theo "Quy tắc kết hợp và chuyển trạng thái" trong data-model.md.
 */
const INSTALL_ID = '3f1c2b9e-8a4d-4c1e-9b2a-1d2e3f4a5b6c';

/** Tin mà bộ luật chấm `danger` (≥ 0,7), `suspicious` và `none`. */
const RULE_DANGER =
  'Vietcombank: tai khoan cua quy khach bi tam khoa. Vui long cung cap ma OTP de mo khoa.';
const RULE_SUSPICIOUS = 'Chúc mừng quý khách đã trúng thưởng một chiếc xe SH!';
const RULE_NONE = 'Tối nay về ăn cơm nhé con';

class StubAnalyzer implements ScamAnalyzer {
  readonly providerId = 'stub';
  readonly modelId = 'stub-1';
  calls = 0;
  lastTimeoutMs?: number;
  constructor(public outcome: AnalyzerOutcome) {}
  analyze(input: AnalysisInput, opts: { timeoutMs: number }): Promise<AnalyzerOutcome> {
    void input;
    this.calls += 1;
    this.lastTimeoutMs = opts.timeoutMs;
    return Promise.resolve(this.outcome);
  }
  estimateMaxCostMicroUsd(): number {
    return 500;
  }
}

class StubQuota implements QuotaGate {
  consumed = 0;
  cost = 0;
  estimates: number[] = [];
  constructor(public allowFull = true) {}
  canUseFull(installId: string, estimatedCostMicroUsd: number): Promise<boolean> {
    void installId;
    this.estimates.push(estimatedCostMicroUsd);
    return Promise.resolve(this.allowFull);
  }
  consumeFull(): Promise<void> {
    this.consumed += 1;
    return Promise.resolve();
  }
  addCost(costMicroUsd: number): Promise<void> {
    this.cost += costMicroUsd;
    return Promise.resolve();
  }
  info(): Promise<QuotaInfo> {
    return Promise.resolve({
      fullRemaining: this.allowFull ? 10 - this.consumed : 0,
      fullLimit: 10,
      resetsAt: '2026-12-26T00:00:00+07:00',
    });
  }
}

function verdict(level: RiskLevel, extra: Partial<AnalyzerVerdict> = {}): AnalyzerOutcome {
  return {
    kind: 'verdict',
    verdict: {
      level,
      category: level === 'no_sign' ? null : 'other',
      reasons: [`Lý do của AI cho mức ${level}.`],
      actions: ['Hỏi người thân trước khi làm gì.'],
      confidence: 'high',
      ...extra,
    },
    usage: { inputTokens: 100, cachedInputTokens: 1500, outputTokens: 100 },
    costMicroUsd: 120,
  };
}

const error = (reason: AnalyzerErrorReason, costMicroUsd?: number): AnalyzerOutcome => ({
  kind: 'error',
  reason,
  ...(costMicroUsd === undefined ? {} : { costMicroUsd }),
});

function setup(outcome: AnalyzerOutcome, allowFull = true) {
  const analyzer = new StubAnalyzer(outcome);
  const quota = new StubQuota(allowFull);
  const service = new CheckService(analyzer, quota, new SafetyGuard(), new RuleEngine(), {
    timeoutMs: 8000,
  });
  const check = (text: string, inputType: 'text' | 'image_ocr' = 'text') =>
    service.check({ text, inputType, installId: INSTALL_ID });
  return { analyzer, quota, check };
}

/** Bất biến chung cho mọi kết quả (data-model.md CheckResult, Hiến pháp Nguyên tắc I). */
function expectInvariants(result: CheckResult): void {
  expect(result.quota).toBeDefined();
  if (result.status === 'ok') {
    expect(result.level).toBeDefined();
    expect(result.mode).toBeDefined();
    for (const list of [result.reasons, result.actions]) {
      expect(list?.length).toBeGreaterThanOrEqual(1);
      expect(list?.length).toBeLessThanOrEqual(3);
    }
  } else {
    expect(result.level).toBeUndefined();
    expect(result.mode).toBeUndefined();
  }
  if (result.mode === 'basic') expect(result.level).not.toBe('no_sign');
  if (result.level === 'no_sign' || result.status === 'unavailable') {
    expect(result.caution).toBe(CAUTION_TEXT);
  }
  if (result.status !== 'ok') expect(result.message).toBeTruthy();
}

describe('CheckService – AI succeeds', () => {
  it.each<[string, RiskLevel, string, RiskLevel]>([
    ['AI danger, rules none', 'danger', RULE_NONE, 'danger'],
    ['AI suspicious, rules danger', 'suspicious', RULE_DANGER, 'danger'],
    ['AI no_sign, rules danger', 'no_sign', RULE_DANGER, 'danger'],
    ['AI no_sign, rules suspicious (below 0.7)', 'no_sign', RULE_SUSPICIOUS, 'no_sign'],
    ['AI suspicious, rules suspicious', 'suspicious', RULE_SUSPICIOUS, 'suspicious'],
    ['AI danger, rules danger', 'danger', RULE_DANGER, 'danger'],
  ])('%s → %s/full', async (_name, aiLevel, text, expected) => {
    const { check, quota } = setup(verdict(aiLevel));
    const result = await check(text);
    expect(result).toMatchObject({ status: 'ok', mode: 'full', level: expected });
    expect(quota.consumed).toBe(1);
    expect(quota.cost).toBe(120);
    expectInvariants(result);
  });

  it('passes the configured timeout and the worst-case cost estimate', async () => {
    const { check, analyzer, quota } = setup(verdict('danger'));
    await check(RULE_NONE);
    expect(analyzer.lastTimeoutMs).toBe(8000);
    expect(quota.estimates).toEqual([500]);
  });

  it('adds the rule reasons when the rules raise the level', async () => {
    const { check } = setup(verdict('no_sign'));
    const result = await check(RULE_DANGER);
    expect(result.reasons?.some((r) => r.includes('OTP'))).toBe(true);
    expect(result.caution).toBeUndefined();
  });

  it('does not repeat rule reasons when the AI already gives the same level', async () => {
    const { check } = setup(verdict('danger'));
    const result = await check(RULE_DANGER);
    expect(result.reasons).toEqual(['Lý do của AI cho mức danger.']);
  });

  it('always adds the caution to no_sign', async () => {
    const { check } = setup(verdict('no_sign'));
    const result = await check(RULE_NONE);
    expect(result).toMatchObject({ level: 'no_sign', caution: CAUTION_TEXT });
  });

  it('passes every AI string through the SafetyGuard', async () => {
    const { check } = setup(
      verdict('no_sign', {
        reasons: ['Tin nhắn này an toàn, bạn yên tâm.', 'Người gửi là người quen.'],
        actions: ['Không phải lừa đảo, cứ làm theo.'],
      }),
    );
    const result = await check(RULE_NONE);
    expect(result.reasons).toEqual([SAFETY_REPLACEMENTS.reason, 'Người gửi là người quen.']);
    expect(result.actions).toEqual([SAFETY_REPLACEMENTS.action]);
  });

  it('keeps at most 3 reasons and actions', async () => {
    const { check } = setup(
      verdict('suspicious', { reasons: ['a1', 'a2', 'a3'], actions: ['b1', 'b2', 'b3'] }),
    );
    const result = await check(RULE_DANGER);
    expect(result.reasons).toHaveLength(3);
    expect(result.actions).toHaveLength(3);
  });
});

describe('CheckService – AI no_sign with low confidence', () => {
  it('rules none → unavailable, no quota used, cost still counted', async () => {
    const { check, quota } = setup(verdict('no_sign', { confidence: 'low' }));
    const result = await check(RULE_NONE);
    expect(result).toMatchObject({ status: 'unavailable', message: UNAVAILABLE_MESSAGE });
    expect(quota.consumed).toBe(0);
    expect(quota.cost).toBe(120);
    expectInvariants(result);
  });

  it('rules suspicious → suspicious/basic, no quota used', async () => {
    const { check, quota } = setup(verdict('no_sign', { confidence: 'low' }));
    const result = await check(RULE_SUSPICIOUS);
    expect(result).toMatchObject({ status: 'ok', level: 'suspicious', mode: 'basic' });
    expect(quota.consumed).toBe(0);
    expectInvariants(result);
  });

  it('a low-confidence danger is still used', async () => {
    const { check } = setup(verdict('danger', { confidence: 'low' }));
    expect(await check(RULE_NONE)).toMatchObject({ status: 'ok', level: 'danger', mode: 'full' });
  });
});

describe('CheckService – AI fails', () => {
  it.each<AnalyzerErrorReason>([
    'timeout',
    'rate_limited',
    'provider_error',
    'invalid_output',
    'refused',
  ])('%s + rules none → unavailable, no quota used', async (reason) => {
    const { check, quota } = setup(error(reason));
    const result = await check(RULE_NONE);
    expect(result).toMatchObject({
      status: 'unavailable',
      caution: CAUTION_TEXT,
      message: UNAVAILABLE_MESSAGE,
    });
    expect(quota.consumed).toBe(0);
    expectInvariants(result);
  });

  it.each<[string, RiskLevel]>([
    [RULE_DANGER, 'danger'],
    [RULE_SUSPICIOUS, 'suspicious'],
  ])('rules with signs → basic result (%s)', async (text, level) => {
    const { check, quota } = setup(error('timeout'));
    const result = await check(text);
    expect(result).toMatchObject({ status: 'ok', mode: 'basic', level });
    expect(quota.consumed).toBe(0);
    expectInvariants(result);
  });

  it('still counts a cost the provider reported', async () => {
    const { check, quota } = setup(error('invalid_output', 80));
    await check(RULE_NONE);
    expect(quota.cost).toBe(80);
  });
});

describe('CheckService – basic mode (no full checks left or budget reached)', () => {
  it('rules none → unavailable with BASIC_INCONCLUSIVE, AI not called', async () => {
    const { check, analyzer, quota } = setup(verdict('no_sign'), false);
    const result = await check(RULE_NONE);
    expect(result).toMatchObject({ status: 'unavailable', message: BASIC_INCONCLUSIVE });
    expect(analyzer.calls).toBe(0);
    expect(quota.consumed).toBe(0);
    expect(quota.cost).toBe(0);
    expectInvariants(result);
  });

  it('rules danger → danger/basic, AI not called', async () => {
    const { check, analyzer } = setup(verdict('no_sign'), false);
    const result = await check(RULE_DANGER);
    expect(result).toMatchObject({ status: 'ok', mode: 'basic', level: 'danger' });
    expect(result.quota.fullRemaining).toBe(0);
    expect(analyzer.calls).toBe(0);
    expectInvariants(result);
  });

  it('never returns no_sign in basic mode, for any combination', async () => {
    const outcomes = [
      verdict('no_sign'),
      verdict('no_sign', { confidence: 'low' }),
      verdict('suspicious'),
      error('timeout'),
      error('refused'),
    ];
    for (const outcome of outcomes) {
      for (const allowFull of [true, false]) {
        for (const text of [RULE_DANGER, RULE_SUSPICIOUS, RULE_NONE]) {
          const result = await setup(outcome, allowFull).check(text);
          expectInvariants(result);
        }
      }
    }
  });
});

describe('CheckService – input validation (data-model.md CheckRequest.text)', () => {
  it.each<[string, string, 'text' | 'image_ocr', string]>([
    ['empty', '', 'text', REJECTED_MESSAGES.empty],
    ['whitespace only', ' \n\t  ', 'text', REJECTED_MESSAGES.empty],
    ['over 5,000 characters', 'a'.repeat(5001), 'text', REJECTED_MESSAGES.tooLong],
    [
      'screenshot text under 10 letters/digits',
      '… ! ab 12 …',
      'image_ocr',
      REJECTED_MESSAGES.ocrUnreadable,
    ],
  ])('%s → rejected without calling AI or using quota', async (_n, text, inputType, message) => {
    const { check, analyzer, quota } = setup(verdict('danger'));
    const result = await check(text, inputType);
    expect(result).toMatchObject({ status: 'rejected', message });
    expect(result.quota).toBeDefined();
    expect(analyzer.calls).toBe(0);
    expect(quota.consumed).toBe(0);
  });

  it('accepts exactly 5,000 characters after trimming', async () => {
    const { check } = setup(verdict('danger'));
    const result = await check(`  ${'a'.repeat(5000)}  `);
    expect(result.status).toBe('ok');
  });
});

describe('FixedQuotaGate (until US4)', () => {
  it('always allows full checks and reports the configured limit', async () => {
    const gate = new FixedQuotaGate(10, () => new Date('2026-12-25T20:00:00Z'));
    expect(await gate.canUseFull(INSTALL_ID, 1_000_000)).toBe(true);
    // 20:00 UTC ngày 25 = 03:00 ngày 26 giờ Việt Nam → reset lúc 00:00 ngày 27 giờ Việt Nam.
    expect(await gate.info(INSTALL_ID)).toEqual({
      fullRemaining: 10,
      fullLimit: 10,
      resetsAt: '2026-12-27T00:00:00+07:00',
    });
  });
});
