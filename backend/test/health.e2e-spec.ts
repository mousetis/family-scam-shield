import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { FakeAnalyzer } from '../src/analysis/fake.analyzer';
import { SCAM_ANALYZER } from '../src/analysis/scam-analyzer';
import { AppModule } from '../src/app.module';
import { JsonLogger } from '../src/logging/json-logger';
import { REDIS } from '../src/redis/redis.module';
import { FakeRedis } from './support/fake-redis';

describe('GET /healthz (e2e)', () => {
  let app: INestApplication<App>;
  let analyzer: FakeAnalyzer;
  let redis: FakeRedis;

  beforeEach(async () => {
    analyzer = new FakeAnalyzer();
    redis = new FakeRedis();
    const logger = new JsonLogger(() => undefined);
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(SCAM_ANALYZER)
      .useValue(analyzer)
      .overrideProvider(REDIS)
      .useValue(redis)
      .overrideProvider(JsonLogger)
      .useValue(logger)
      .compile();
    app = moduleRef.createNestApplication({ logger });
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('returns 200 without calling the AI provider or Redis', async () => {
    const spy = jest.spyOn(redis, 'get');
    await request(app.getHttpServer()).get('/healthz').expect(200).expect({ status: 'ok' });
    expect(analyzer.calls).toBe(0);
    expect(spy).not.toHaveBeenCalled();
    expect(redis.dump()).toEqual({});
  });

  it('closes the Redis connection on shutdown', async () => {
    await app.close();
    expect(redis.quitCalled).toBe(true);
  });
});
