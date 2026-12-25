import { Global, Module } from '@nestjs/common';
import { APP_CONFIG } from '../config/config.module';
import { AiProvider, AppConfig } from '../config/config.schema';
import { JsonLogger } from '../logging/json-logger';
import { AnthropicAnalyzer } from './anthropic.analyzer';
import { FakeAnalyzer } from './fake.analyzer';
import { SCAM_ANALYZER, ScamAnalyzer } from './scam-analyzer';

type AnalyzerBuilder = (config: AppConfig, logger?: JsonLogger) => ScamAnalyzer;

/** Giá đã được config.schema.ts bắt buộc khi AI_PROVIDER khác fake. */
function pricesFrom(config: AppConfig) {
  return {
    inputPerMTok: config.AI_PRICE_INPUT_PER_MTOK ?? 0,
    cachedInputPerMTok: config.AI_PRICE_CACHED_INPUT_PER_MTOK ?? 0,
    outputPerMTok: config.AI_PRICE_OUTPUT_PER_MTOK ?? 0,
  };
}

/**
 * Bảng adapter theo AI_PROVIDER. Adapter gemini được thêm ở T070.
 */
const BUILDERS: Partial<Record<AiProvider, AnalyzerBuilder>> = {
  fake: (config) => new FakeAnalyzer({ mode: config.FAKE_MODE }),
  anthropic: (config, logger) =>
    new AnthropicAnalyzer({
      // Khoá chỉ đọc từ biến môi trường phía server; config.schema.ts đã bắt buộc khi chọn anthropic.
      apiKey: config.ANTHROPIC_API_KEY ?? '',
      model: config.ANTHROPIC_MODEL,
      prices: pricesFrom(config),
      logger,
    }),
};

export class AnalyzerNotAvailableError extends Error {
  constructor(provider: string) {
    super(`AI provider "${provider}" has no adapter yet`);
    this.name = 'AnalyzerNotAvailableError';
  }
}

/** Chọn adapter theo AI_PROVIDER. Nhà cung cấp chưa có adapter thì dừng khởi động. */
export function createAnalyzer(
  config: AppConfig,
  builders: Partial<Record<AiProvider, AnalyzerBuilder>> = BUILDERS,
  logger?: JsonLogger,
): ScamAnalyzer {
  const build = builders[config.AI_PROVIDER];
  if (!build) throw new AnalyzerNotAvailableError(config.AI_PROVIDER);
  return build(config, logger);
}

@Global()
@Module({
  providers: [
    {
      provide: SCAM_ANALYZER,
      inject: [APP_CONFIG, JsonLogger],
      useFactory: (config: AppConfig, logger: JsonLogger) =>
        createAnalyzer(config, BUILDERS, logger),
    },
  ],
  exports: [SCAM_ANALYZER],
})
export class AnalysisModule {}
