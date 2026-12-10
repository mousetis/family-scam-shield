import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AnalysisModule } from './analysis/analyzer.factory';
import { ConfigModule } from './config/config.module';
import { LoggingModule } from './logging/logging.module';
import { RedisModule } from './redis/redis.module';

@Module({
  imports: [ConfigModule.forRoot(), LoggingModule, AnalysisModule, RedisModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
