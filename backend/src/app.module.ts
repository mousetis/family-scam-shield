import { Module } from '@nestjs/common';
import { AnalysisModule } from './analysis/analyzer.factory';
import { ConfigModule } from './config/config.module';
import { HealthController } from './health/health.controller';
import { LoggingModule } from './logging/logging.module';
import { RedisModule } from './redis/redis.module';

@Module({
  imports: [ConfigModule.forRoot(), LoggingModule, AnalysisModule, RedisModule],
  controllers: [HealthController],
})
export class AppModule {}
