import { Global, Module } from '@nestjs/common';
import { APP_CONFIG } from '../config/config.module';
import { AiProvider, AppConfig } from '../config/config.schema';
import { FakeAnalyzer } from './fake.analyzer';
import { SCAM_ANALYZER, ScamAnalyzer } from './scam-analyzer';

type AnalyzerBuilder = (config: AppConfig) => ScamAnalyzer;

/**
 * Bảng adapter theo AI_PROVIDER. Adapter thật được thêm ở T038 (anthropic) và T070 (gemini).
 */
const BUILDERS: Partial<Record<AiProvider, AnalyzerBuilder>> = {
  fake: (config) => new FakeAnalyzer({ mode: config.FAKE_MODE }),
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
): ScamAnalyzer {
  const build = builders[config.AI_PROVIDER];
  if (!build) throw new AnalyzerNotAvailableError(config.AI_PROVIDER);
  return build(config);
}

@Global()
@Module({
  providers: [
    {
      provide: SCAM_ANALYZER,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => createAnalyzer(config),
    },
  ],
  exports: [SCAM_ANALYZER],
})
export class AnalysisModule {}
