import { randomUUID } from 'node:crypto';
import { RISK_LEVELS } from '../../src/common/types';
import { AnalyzerOutcome, ScamAnalyzer } from '../../src/analysis/scam-analyzer';

/**
 * Bộ test hợp đồng dùng chung cho mọi adapter AI (contracts/ai-provider.md "Bộ test hợp đồng").
 * Mỗi adapter cung cấp một harness dựng adapter cho từng tình huống, gọi API thật được giả lập
 * bằng HTTP fixture. Gọi `runAnalyzerContract(harness)` bên trong một file `*.spec.ts`.
 */
export const CONTRACT_SCENARIOS = [
  'valid',
  'invalid_schema',
  'broken_json',
  'timeout',
  'rate_limited',
  'server_error',
  'refused',
] as const;
export type ContractScenario = (typeof CONTRACT_SCENARIOS)[number];

export interface ContractSubject {
  analyzer: ScamAnalyzer;
  /** Mọi dòng log adapter đã ghi trong lần gọi. */
  logs: () => string[];
}

export interface AnalyzerContractHarness {
  name: string;
  create(scenario: ContractScenario): ContractSubject;
  /** Tình huống adapter không mô phỏng được (ví dụ FakeAnalyzer không có lỗi 5xx). */
  unsupported?: readonly ContractScenario[];
  /** Thời gian chờ dùng trong test, đủ ngắn để tình huống `timeout` chạy nhanh. */
  timeoutMs?: number;
}

const EXPECTED_ERROR: Partial<Record<ContractScenario, string>> = {
  invalid_schema: 'invalid_output',
  broken_json: 'invalid_output',
  timeout: 'timeout',
  rate_limited: 'rate_limited',
  server_error: 'provider_error',
  refused: 'refused',
};

export function runAnalyzerContract(harness: AnalyzerContractHarness): void {
  const timeoutMs = harness.timeoutMs ?? 200;
  const scenarios = CONTRACT_SCENARIOS.filter((s) => !harness.unsupported?.includes(s));

  describe(`ScamAnalyzer contract: ${harness.name}`, () => {
    let marker: string;
    beforeEach(() => {
      marker = `MARKER-${randomUUID()}`;
    });

    const run = async (
      scenario: ContractScenario,
    ): Promise<{ outcome: AnalyzerOutcome; logs: string[] }> => {
      const subject = harness.create(scenario);
      const outcome = await subject.analyzer.analyze(
        { text: `Vui lòng cung cấp mã OTP ${marker}`, inputType: 'text' },
        { timeoutMs },
      );
      return { outcome, logs: subject.logs() };
    };

    it('valid response → verdict with a level, 1–3 reasons and 1–3 actions', async () => {
      const { outcome } = await run('valid');
      expect(outcome.kind).toBe('verdict');
      if (outcome.kind !== 'verdict') return;
      expect(RISK_LEVELS).toContain(outcome.verdict.level);
      expect(outcome.verdict.reasons.length).toBeGreaterThanOrEqual(1);
      expect(outcome.verdict.reasons.length).toBeLessThanOrEqual(3);
      expect(outcome.verdict.actions.length).toBeGreaterThanOrEqual(1);
      expect(outcome.verdict.actions.length).toBeLessThanOrEqual(3);
      expect(Number.isFinite(outcome.costMicroUsd)).toBe(true);
      expect(outcome.costMicroUsd).toBeGreaterThanOrEqual(0);
      for (const n of Object.values(outcome.usage)) expect(Number.isInteger(n)).toBe(true);
    });

    for (const scenario of scenarios.filter((s) => s !== 'valid')) {
      it(`${scenario} → error "${EXPECTED_ERROR[scenario]}" without throwing`, async () => {
        const { outcome } = await run(scenario);
        expect(outcome).toMatchObject({ kind: 'error', reason: EXPECTED_ERROR[scenario] });
      });
    }

    it('times out within the configured limit', async () => {
      if (harness.unsupported?.includes('timeout')) return;
      const started = Date.now();
      await run('timeout');
      expect(Date.now() - started).toBeLessThan(timeoutMs + 2000);
    });

    it.each(scenarios)('never logs the content (%s)', async (scenario) => {
      const { logs } = await run(scenario);
      for (const line of logs) expect(line).not.toContain(marker);
    });

    it('estimates a positive, finite worst-case cost', () => {
      const { analyzer } = harness.create('valid');
      const cost = analyzer.estimateMaxCostMicroUsd({ text: 'x'.repeat(5000), inputType: 'text' });
      expect(Number.isFinite(cost)).toBe(true);
      expect(cost).toBeGreaterThan(0);
    });
  });
}
