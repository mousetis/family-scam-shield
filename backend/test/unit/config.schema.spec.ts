import { ConfigValidationError, loadConfig } from '../../src/config/config.schema';

const PRICES = {
  AI_PRICE_INPUT_PER_MTOK: '0.10',
  AI_PRICE_CACHED_INPUT_PER_MTOK: '0.01',
  AI_PRICE_OUTPUT_PER_MTOK: '0.50',
};

describe('loadConfig', () => {
  it('uses safe defaults with the fake provider and no keys', () => {
    const cfg = loadConfig({});
    expect(cfg.AI_PROVIDER).toBe('fake');
    expect(cfg.PORT).toBe(3000);
    expect(cfg.AI_TIMEOUT_MS).toBe(8000);
    expect(cfg.QUOTA_DAILY_FULL).toBe(10);
    expect(cfg.BUDGET_DAILY_MICRO_USD).toBe(210000);
    expect(cfg.ANTHROPIC_MODEL).toBe('claude-haiku-5-5');
  });

  it('coerces numeric values', () => {
    const cfg = loadConfig({ PORT: '8080', QUOTA_DAILY_FULL: '3', ...PRICES });
    expect(cfg.PORT).toBe(8080);
    expect(cfg.QUOTA_DAILY_FULL).toBe(3);
    expect(cfg.AI_PRICE_OUTPUT_PER_MTOK).toBe(0.5);
  });

  it('fails fast when the anthropic key is missing or empty', () => {
    expect(() => loadConfig({ AI_PROVIDER: 'anthropic', ...PRICES })).toThrow(
      ConfigValidationError,
    );
    expect(() =>
      loadConfig({ AI_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: '  ', ...PRICES }),
    ).toThrow(/ANTHROPIC_API_KEY/);
  });

  it('fails fast when the gemini key is missing', () => {
    expect(() => loadConfig({ AI_PROVIDER: 'gemini', ...PRICES })).toThrow(/GEMINI_API_KEY/);
  });

  it('does not require the key of a provider that is not selected', () => {
    const cfg = loadConfig({ AI_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'k', ...PRICES });
    expect(cfg.GEMINI_API_KEY).toBeUndefined();
  });

  it('requires prices for real providers', () => {
    expect(() => loadConfig({ AI_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'k' })).toThrow(
      /AI_PRICE_INPUT_PER_MTOK/,
    );
  });

  it('rejects unknown providers, fake modes and bad redis urls', () => {
    expect(() => loadConfig({ AI_PROVIDER: 'openai' })).toThrow(/AI_PROVIDER/);
    expect(() => loadConfig({ FAKE_MODE: 'boom' })).toThrow(/FAKE_MODE/);
    expect(() => loadConfig({ REDIS_URL: 'http://x' })).toThrow(/REDIS_URL/);
  });

  it('never puts secret values in the error message', () => {
    const secret = 'sk-SECRET-VALUE-123';
    let message = '';
    try {
      loadConfig({ AI_PROVIDER: 'gemini', ANTHROPIC_API_KEY: secret, PORT: 'not-a-number' });
    } catch (err) {
      message = (err as Error).message;
    }
    expect(message).toMatch(/PORT/);
    expect(message).not.toContain(secret);
    expect(message).not.toContain('not-a-number');
  });
});
