import { AnthropicAnalyzer } from '../../src/analysis/anthropic.analyzer';
import { AnalyzerNotAvailableError, createAnalyzer } from '../../src/analysis/analyzer.factory';
import { FakeAnalyzer } from '../../src/analysis/fake.analyzer';
import { loadConfig } from '../../src/config/config.schema';
import { SafetyGuard } from '../../src/safety/safety-guard';

const input = { text: 'Ngân hàng thông báo...', inputType: 'text' as const };
const opts = { timeoutMs: 8000 };

describe('FakeAnalyzer', () => {
  it.each(['danger', 'suspicious', 'no_sign'] as const)(
    'mode %s returns a verdict with 1–3 reasons and actions',
    async (mode) => {
      const analyzer = new FakeAnalyzer({ mode });
      const out = await analyzer.analyze(input, opts);
      expect(out.kind).toBe('verdict');
      if (out.kind !== 'verdict') return;
      expect(out.verdict.level).toBe(mode);
      expect(out.verdict.reasons.length).toBeGreaterThanOrEqual(1);
      expect(out.verdict.reasons.length).toBeLessThanOrEqual(3);
      expect(out.verdict.actions.length).toBeGreaterThanOrEqual(1);
      expect(out.verdict.actions.length).toBeLessThanOrEqual(3);
      expect(out.costMicroUsd).toBeGreaterThan(0);
    },
  );

  it.each([
    ['timeout', 'timeout'],
    ['invalid', 'invalid_output'],
    ['rate_limited', 'rate_limited'],
    ['refused', 'refused'],
  ] as const)('mode %s returns error %s without throwing', async (mode, reason) => {
    const out = await new FakeAnalyzer({ mode }).analyze(input, opts);
    expect(out).toEqual({ kind: 'error', reason });
  });

  it('supports low confidence, runtime mode changes and call counting', async () => {
    const analyzer = new FakeAnalyzer({ mode: 'no_sign', confidence: 'low' });
    const first = await analyzer.analyze(input, opts);
    expect(first.kind === 'verdict' && first.verdict.confidence).toBe('low');
    analyzer.mode = 'timeout';
    expect((await analyzer.analyze(input, opts)).kind).toBe('error');
    expect(analyzer.calls).toBe(2);
  });

  it('estimates a worst-case cost not lower than the real cost', async () => {
    const analyzer = new FakeAnalyzer();
    const out = await analyzer.analyze(input, opts);
    expect(out.kind === 'verdict' && out.costMicroUsd).toBeLessThanOrEqual(
      analyzer.estimateMaxCostMicroUsd(input),
    );
  });

  it('fixed fake texts contain no forbidden safe-claims', async () => {
    const guard = new SafetyGuard();
    for (const mode of ['danger', 'suspicious', 'no_sign'] as const) {
      const out = await new FakeAnalyzer({ mode }).analyze(input, opts);
      if (out.kind !== 'verdict') throw new Error('expected verdict');
      for (const text of [...out.verdict.reasons, ...out.verdict.actions]) {
        expect(guard.containsForbidden(text)).toBe(false);
      }
    }
  });
});

describe('createAnalyzer', () => {
  it('builds the fake analyzer with FAKE_MODE', () => {
    const analyzer = createAnalyzer(loadConfig({ AI_PROVIDER: 'fake', FAKE_MODE: 'refused' }));
    expect(analyzer).toBeInstanceOf(FakeAnalyzer);
    expect((analyzer as FakeAnalyzer).mode).toBe('refused');
  });

  it('builds the Anthropic adapter with the configured model (no network call)', () => {
    const analyzer = createAnalyzer(
      loadConfig({
        AI_PROVIDER: 'anthropic',
        ANTHROPIC_API_KEY: 'test-key-not-real',
        AI_PRICE_INPUT_PER_MTOK: '0.1',
        AI_PRICE_CACHED_INPUT_PER_MTOK: '0.01',
        AI_PRICE_OUTPUT_PER_MTOK: '0.5',
      }),
    );
    expect(analyzer).toBeInstanceOf(AnthropicAnalyzer);
    expect(analyzer.providerId).toBe('anthropic');
    expect(analyzer.modelId).toBe('claude-haiku-5-5');
  });

  it('fails for a provider without an adapter', () => {
    const config = loadConfig({
      AI_PROVIDER: 'gemini',
      GEMINI_API_KEY: 'k',
      AI_PRICE_INPUT_PER_MTOK: '1',
      AI_PRICE_CACHED_INPUT_PER_MTOK: '1',
      AI_PRICE_OUTPUT_PER_MTOK: '1',
    });
    expect(() => createAnalyzer(config, {})).toThrow(AnalyzerNotAvailableError);
  });

  it('uses the builder registered for the selected provider', () => {
    const custom = new FakeAnalyzer({ mode: 'suspicious' });
    const config = loadConfig({});
    expect(createAnalyzer(config, { fake: () => custom })).toBe(custom);
  });
});
