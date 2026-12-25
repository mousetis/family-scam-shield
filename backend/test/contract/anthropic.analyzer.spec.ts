import { AnthropicAnalyzer, AnthropicAnalyzerOptions } from '../../src/analysis/anthropic.analyzer';
import { FakeAnalyzer } from '../../src/analysis/fake.analyzer';
import { USER_BLOCK_TAG } from '../../src/analysis/prompt/system-prompt.vi';
import { FakeMode } from '../../src/config/config.schema';
import { JsonLogger } from '../../src/logging/json-logger';
import { ContractScenario, runAnalyzerContract } from './analyzer.contract';

/**
 * HTTP fixture thay cho API Anthropic thật: không gọi mạng, không cần khoá.
 * Ghi lại thân yêu cầu để kiểm tra tham số gửi đi.
 */
const VALID_VERDICT = {
  level: 'danger',
  category: 'bank_impersonation',
  reasons: ['Tin nhắn giả danh ngân hàng và đòi mã OTP.'],
  actions: ['Không đưa mã OTP cho bất kỳ ai.'],
  confidence: 'high',
};

const USAGE = {
  input_tokens: 300,
  cache_creation_input_tokens: 0,
  cache_read_input_tokens: 1500,
  output_tokens: 120,
};

function message(text: string, stopReason = 'end_turn'): Record<string, unknown> {
  return {
    id: 'msg_fixture',
    type: 'message',
    role: 'assistant',
    model: 'claude-haiku-5-5',
    content: text ? [{ type: 'text', text }] : [],
    stop_reason: stopReason,
    stop_sequence: null,
    stop_details: stopReason === 'refusal' ? { type: 'refusal', category: null } : null,
    usage: USAGE,
  };
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'request-id': 'req_fixture' },
  });
}

const apiError = (type: string): Record<string, unknown> => ({
  type: 'error',
  error: { type, message: 'fixture error' },
});

function fixtureFetch(
  scenario: ContractScenario,
  requests: Record<string, unknown>[],
): typeof fetch {
  return (_url, init) => {
    requests.push(JSON.parse(init?.body as string) as Record<string, unknown>);
    switch (scenario) {
      case 'valid':
        return Promise.resolve(json(200, message(JSON.stringify(VALID_VERDICT))));
      case 'invalid_schema':
        return Promise.resolve(
          json(200, message(JSON.stringify({ ...VALID_VERDICT, level: 'safe' }))),
        );
      case 'broken_json':
        return Promise.resolve(json(200, message('{"level": "danger", "reasons": [')));
      case 'rate_limited':
        return Promise.resolve(json(429, apiError('rate_limit_error')));
      case 'server_error':
        return Promise.resolve(json(500, apiError('api_error')));
      case 'refused':
        return Promise.resolve(json(200, message('', 'refusal')));
      case 'timeout':
        // Không bao giờ trả lời; chỉ kết thúc khi bị huỷ.
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          );
        });
    }
  };
}

const PRICES = { inputPerMTok: 0.1, cachedInputPerMTok: 0.01, outputPerMTok: 0.5 };

function build(
  scenario: ContractScenario,
  extra: Partial<AnthropicAnalyzerOptions> = {},
): { analyzer: AnthropicAnalyzer; logs: string[]; requests: Record<string, unknown>[] } {
  const logs: string[] = [];
  const requests: Record<string, unknown>[] = [];
  const analyzer = new AnthropicAnalyzer({
    apiKey: 'test-key-not-real',
    model: 'claude-haiku-5-5',
    prices: PRICES,
    logger: new JsonLogger((line) => logs.push(line)),
    fetch: fixtureFetch(scenario, requests),
    ...extra,
  });
  return { analyzer, logs, requests };
}

runAnalyzerContract({
  name: 'AnthropicAnalyzer (HTTP fixtures)',
  create: (scenario) => {
    const { analyzer, logs } = build(scenario);
    return { analyzer, logs: () => logs };
  },
});

const FAKE_MODES: Partial<Record<ContractScenario, FakeMode>> = {
  valid: 'danger',
  invalid_schema: 'invalid',
  broken_json: 'invalid',
  timeout: 'timeout',
  rate_limited: 'rate_limited',
  refused: 'refused',
};

runAnalyzerContract({
  name: 'FakeAnalyzer',
  unsupported: ['server_error'],
  create: (scenario) => ({
    analyzer: new FakeAnalyzer({ mode: FAKE_MODES[scenario] }),
    logs: () => [],
  }),
});

describe('AnthropicAnalyzer request', () => {
  const send = async (inputType: 'text' | 'image_ocr' = 'text') => {
    const { analyzer, requests } = build('valid');
    const outcome = await analyzer.analyze({ text: 'Xin chào', inputType }, { timeoutMs: 8000 });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- thân yêu cầu JSON tự do trong test
    return { outcome, body: requests[0] as Record<string, any> };
  };

  it('uses the configured model, no extended thinking and at most 600 output tokens', async () => {
    const { body } = await send();
    expect(body.model).toBe('claude-haiku-5-5');
    expect(body.thinking).toEqual({ type: 'disabled' });
    expect(body.max_tokens).toBeLessThanOrEqual(600);
    expect(body.stream).toBeFalsy();
  });

  it('asks for structured output with the shared JSON schema', async () => {
    const { body } = await send();
    expect(body.output_config.format.type).toBe('json_schema');
    expect(body.output_config.format.schema.required).toContain('level');
  });

  it('caches the shared system prompt and keeps user text in the marked user block', async () => {
    const { body } = await send();
    expect(body.system).toHaveLength(1);
    expect(body.system[0].cache_control).toEqual({ type: 'ephemeral' });
    expect(body.system[0].text).not.toContain('Xin chào');
    expect(body.messages).toHaveLength(1);
    expect(body.messages[0].role).toBe('user');
    expect(JSON.stringify(body.messages[0].content)).toContain(`<${USER_BLOCK_TAG}>`);
  });

  it('computes cost in micro-USD from usage and configured prices', async () => {
    const { outcome } = await send();
    // 300 × 0.1 + 1500 × 0.01 + 120 × 0.5 = 30 + 15 + 60 micro-USD
    expect(outcome).toMatchObject({
      kind: 'verdict',
      costMicroUsd: 105,
      usage: { inputTokens: 300, cachedInputTokens: 1500, outputTokens: 120 },
    });
  });

  it('logs one allow-listed ai_call record per call', async () => {
    const { analyzer, logs } = build('rate_limited');
    await analyzer.analyze({ text: 'abc', inputType: 'text' }, { timeoutMs: 8000 });
    expect(logs).toHaveLength(1);
    expect(JSON.parse(logs[0])).toMatchObject({
      event: 'ai_call',
      provider: 'anthropic',
      errorCode: 'rate_limited',
      httpStatus: 429,
    });
  });

  it('does not retry on its own (the user retries)', async () => {
    const { analyzer, requests } = build('server_error');
    await analyzer.analyze({ text: 'abc', inputType: 'text' }, { timeoutMs: 8000 });
    expect(requests).toHaveLength(1);
  });
});
