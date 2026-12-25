import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { App } from 'supertest/types';
import { FakeAnalyzer } from '../../src/analysis/fake.analyzer';
import { SCAM_ANALYZER } from '../../src/analysis/scam-analyzer';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/configure-app';
import { JsonLogger } from '../../src/logging/json-logger';
import { REDIS } from '../../src/redis/redis.module';
import { FakeRedis } from './fake-redis';

export interface TestApp {
  app: INestApplication<App>;
  analyzer: FakeAnalyzer;
  redis: FakeRedis;
  /** Mọi dòng log ứng dụng đã ghi. */
  logs: string[];
}

/** Dựng toàn bộ ứng dụng với FakeAnalyzer, Redis giả lập và logger ghi vào mảng (không mạng). */
export async function createTestApp(): Promise<TestApp> {
  const analyzer = new FakeAnalyzer();
  const redis = new FakeRedis();
  const logs: string[] = [];
  const logger = new JsonLogger((line) => logs.push(line));
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(SCAM_ANALYZER)
    .useValue(analyzer)
    .overrideProvider(REDIS)
    .useValue(redis)
    .overrideProvider(JsonLogger)
    .useValue(logger)
    .compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>({ logger });
  configureApp(app);
  await app.init();
  return { app, analyzer, redis, logs };
}
