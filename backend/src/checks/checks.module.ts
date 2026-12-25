import { Module } from '@nestjs/common';
import { APP_CONFIG } from '../config/config.module';
import { AppConfig } from '../config/config.schema';
import { FixedQuotaGate, QUOTA_GATE } from '../quota/quota-gate';
import { RuleEngine } from '../rules/rule-engine';
import { SafetyGuard } from '../safety/safety-guard';
import { CheckController } from './check.controller';
import { CHECK_OPTIONS, CheckService, CheckServiceOptions } from './check.service';

@Module({
  controllers: [CheckController],
  providers: [
    CheckService,
    { provide: SafetyGuard, useValue: new SafetyGuard() },
    { provide: RuleEngine, useValue: new RuleEngine() },
    {
      provide: CHECK_OPTIONS,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig): CheckServiceOptions => ({ timeoutMs: config.AI_TIMEOUT_MS }),
    },
    {
      // Tạm thời cho US1; US4 (T060) thay bằng hạn mức thật trong Redis.
      provide: QUOTA_GATE,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => new FixedQuotaGate(config.QUOTA_DAILY_FULL),
    },
  ],
})
export class ChecksModule {}
