import Anthropic from '@anthropic-ai/sdk';
import { JsonLogger, LogFields } from '../logging/json-logger';
import { buildUserContent, SYSTEM_PROMPT_VI } from './prompt/system-prompt.vi';
import { parseVerdict, VERDICT_JSON_SCHEMA } from './prompt/verdict.schema';
import {
  AnalysisInput,
  AnalyzeOptions,
  AnalyzerErrorReason,
  AnalyzerOutcome,
  ScamAnalyzer,
  TokenUsage,
} from './scam-analyzer';

/** Bảng giá từ cấu hình AI_PRICE_* (USD / 1 triệu token). Không ghi cứng trong mã. */
export interface AiPrices {
  inputPerMTok: number;
  cachedInputPerMTok: number;
  outputPerMTok: number;
}

export interface AnthropicAnalyzerOptions {
  apiKey: string;
  model: string;
  prices: AiPrices;
  logger?: JsonLogger;
  /** Chỉ dùng trong test (HTTP fixture). */
  fetch?: typeof fetch;
  maxTokens?: number;
}

/** contracts/ai-provider.md mục 5: max_tokens ≤ 600. */
export const ANTHROPIC_MAX_TOKENS = 600;
/** Ghi vào bộ nhớ đệm tính 1,25 × giá vào (theo bảng giá Anthropic). */
const CACHE_WRITE_MULTIPLIER = 1.25;
/** Ước lượng thận trọng cho tiếng Việt: ~2 ký tự / token (thực tế thường nhiều hơn). */
const WORST_CASE_CHARS_PER_TOKEN = 2;

/**
 * Adapter Claude (mặc định: claude-haiku-5-5, research R1). Tuân theo contracts/ai-provider.md:
 * không ném lỗi, không ghi nội dung, không tự thử lại, kiểm tra schema ở server.
 */
export class AnthropicAnalyzer implements ScamAnalyzer {
  readonly providerId = 'anthropic';
  readonly modelId: string;

  private readonly client: Anthropic;
  private readonly prices: AiPrices;
  private readonly logger?: JsonLogger;
  private readonly maxTokens: number;

  constructor(options: AnthropicAnalyzerOptions) {
    this.modelId = options.model;
    this.prices = options.prices;
    this.logger = options.logger;
    this.maxTokens = Math.min(options.maxTokens ?? ANTHROPIC_MAX_TOKENS, ANTHROPIC_MAX_TOKENS);
    this.client = new Anthropic({
      apiKey: options.apiKey,
      // Người dùng bấm "Thử lại"; SDK không được tự gọi lại (tốn tiền, vượt thời gian chờ).
      maxRetries: 0,
      // SDK không được ghi log: thân yêu cầu chứa nội dung người dùng.
      logLevel: 'off',
      ...(options.fetch ? { fetch: options.fetch } : {}),
    });
  }

  async analyze(input: AnalysisInput, opts: AnalyzeOptions): Promise<AnalyzerOutcome> {
    const startedAt = performance.now();
    let outcome: AnalyzerOutcome;
    let httpStatus: number | undefined;
    try {
      const response = await this.client.messages.create(
        {
          model: this.modelId,
          max_tokens: this.maxTokens,
          thinking: { type: 'disabled' },
          output_config: { format: { type: 'json_schema', schema: VERDICT_JSON_SCHEMA } },
          system: [{ type: 'text', text: SYSTEM_PROMPT_VI, cache_control: { type: 'ephemeral' } }],
          messages: [{ role: 'user', content: buildUserContent(input) }],
        },
        { timeout: opts.timeoutMs },
      );
      outcome = this.toOutcome(response);
    } catch (err: unknown) {
      if (err instanceof Anthropic.APIError && typeof err.status === 'number') {
        httpStatus = err.status;
      }
      outcome = { kind: 'error', reason: classifyError(err) };
    }
    this.log(outcome, Math.round(performance.now() - startedAt), httpStatus);
    return outcome;
  }

  estimateMaxCostMicroUsd(input: AnalysisInput): number {
    const chars = SYSTEM_PROMPT_VI.length + buildUserContent(input).length;
    const inputTokens = Math.ceil(chars / WORST_CASE_CHARS_PER_TOKEN);
    return Math.ceil(
      inputTokens * this.prices.inputPerMTok * CACHE_WRITE_MULTIPLIER +
        this.maxTokens * this.prices.outputPerMTok,
    );
  }

  private toOutcome(response: Anthropic.Message): AnalyzerOutcome {
    const usage = response.usage;
    const cacheWrite = usage.cache_creation_input_tokens ?? 0;
    const tokens: TokenUsage = {
      inputTokens: usage.input_tokens + cacheWrite,
      cachedInputTokens: usage.cache_read_input_tokens ?? 0,
      outputTokens: usage.output_tokens,
    };
    // micro-USD = token × (USD / 1 triệu token).
    const costMicroUsd = Math.ceil(
      usage.input_tokens * this.prices.inputPerMTok +
        cacheWrite * this.prices.inputPerMTok * CACHE_WRITE_MULTIPLIER +
        tokens.cachedInputTokens * this.prices.cachedInputPerMTok +
        tokens.outputTokens * this.prices.outputPerMTok,
    );

    if (response.stop_reason === 'refusal') {
      return { kind: 'error', reason: 'refused', costMicroUsd };
    }
    if (response.stop_reason !== 'end_turn') {
      // max_tokens, schema_enforcement_failed...: đầu ra không trọn vẹn.
      return { kind: 'error', reason: 'invalid_output', costMicroUsd };
    }
    const text = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('');
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return { kind: 'error', reason: 'invalid_output', costMicroUsd };
    }
    const verdict = parseVerdict(raw);
    if (!verdict) return { kind: 'error', reason: 'invalid_output', costMicroUsd };
    return { kind: 'verdict', verdict, usage: tokens, costMicroUsd };
  }

  /** Chỉ ghi số liệu và mã lỗi (research R9). */
  private log(outcome: AnalyzerOutcome, latencyMs: number, httpStatus?: number): void {
    if (!this.logger) return;
    const fields: LogFields = { provider: this.providerId, latencyMs };
    if (outcome.kind === 'verdict') {
      Object.assign(fields, outcome.usage, { costMicroUsd: outcome.costMicroUsd });
    } else {
      fields.errorCode = outcome.reason;
      if (outcome.costMicroUsd !== undefined) fields.costMicroUsd = outcome.costMicroUsd;
      if (httpStatus !== undefined) fields.httpStatus = httpStatus;
    }
    this.logger.event('ai_call', fields, outcome.kind === 'verdict' ? 'INFO' : 'WARNING');
  }
}

/** Phân loại lỗi bằng lớp lỗi của SDK, không so khớp thông điệp. */
export function classifyError(err: unknown): AnalyzerErrorReason {
  if (err instanceof Anthropic.APIConnectionTimeoutError) return 'timeout';
  if (err instanceof Anthropic.RateLimitError) return 'rate_limited';
  return 'provider_error';
}
