import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Body,
  Controller,
  INestApplication,
  Logger,
  Module,
  Post,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import {
  ALLOWED_LOG_KEYS,
  JsonLogger,
  LogFields,
  sanitizeError,
} from '../../src/logging/json-logger';
import { LoggingModule } from '../../src/logging/logging.module';
import { RequestLogContext } from '../../src/logging/request-log-context';

interface TestBody {
  text: string;
}

@Controller('t')
class ProbeController {
  @Post('echo')
  echo(@Body() body: TestBody): { echoed: string } {
    RequestLogContext.set({ inputType: 'text', mode: 'full', riskLevel: 'danger' });
    // Lập trình viên vô tình đưa nội dung vào log: phải bị loại bỏ.
    RequestLogContext.set({ text: body.text, note: body.text } as unknown as LogFields);
    return { echoed: body.text };
  }

  @Post('boom')
  boom(@Body() body: TestBody): never {
    throw new Error(`failed while handling ${body.text}`);
  }

  @Post('bad')
  bad(@Body() body: TestBody): never {
    throw new BadRequestException(`bad input ${body.text}`);
  }

  @Post('nest-logger')
  nestLogger(@Body() body: TestBody): Record<string, never> {
    const logger = new Logger('CheckService');
    logger.log(body.text);
    logger.warn(`warn ${body.text}`);
    logger.error(`error ${body.text}`, `stack with ${body.text}`);
    return {};
  }
}

@Module({ imports: [LoggingModule], controllers: [ProbeController] })
class ProbeModule {}

describe('LoggingInterceptor + JsonLogger', () => {
  let app: INestApplication<App>;
  let lines: string[];
  let marker: string;

  beforeEach(async () => {
    lines = [];
    marker = `MARKER-${randomUUID()}`;
    const logger = new JsonLogger((line) => lines.push(line));
    const moduleRef = await Test.createTestingModule({ imports: [ProbeModule] })
      .overrideProvider(JsonLogger)
      .useValue(logger)
      .compile();
    app = moduleRef.createNestApplication({ logger });
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  const records = (): Record<string, unknown>[] =>
    lines.map((line) => JSON.parse(line) as Record<string, unknown>);

  const expectNoLeak = (): void => {
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      expect(line).not.toContain(marker);
    }
    for (const record of records()) {
      for (const key of Object.keys(record)) {
        expect(ALLOWED_LOG_KEYS).toContain(key);
      }
    }
  };

  it('logs one allow-listed record per request, without the body', async () => {
    await request(app.getHttpServer()).post('/t/echo').send({ text: marker }).expect(201);
    expectNoLeak();
    const req = records().find((r) => r.event === 'http_request');
    expect(req).toMatchObject({
      method: 'POST',
      route: '/t/echo',
      httpStatus: 201,
      inputType: 'text',
      mode: 'full',
      riskLevel: 'danger',
    });
    expect(typeof req?.requestId).toBe('string');
    expect(typeof req?.latencyMs).toBe('number');
    expect(typeof req?.ts).toBe('string');
  });

  it('does not log the message of an unhandled error', async () => {
    await request(app.getHttpServer()).post('/t/boom').send({ text: marker }).expect(500);
    expectNoLeak();
    expect(records().find((r) => r.event === 'http_request')).toMatchObject({
      httpStatus: 500,
      errorCode: 'Error',
    });
  });

  it('does not log the message of an HttpException', async () => {
    await request(app.getHttpServer()).post('/t/bad').send({ text: marker }).expect(400);
    expectNoLeak();
    expect(records().find((r) => r.event === 'http_request')).toMatchObject({
      httpStatus: 400,
      errorCode: 'BadRequestException',
    });
  });

  it('drops free-text messages passed to the Nest logger from app code', async () => {
    await request(app.getHttpServer()).post('/t/nest-logger').send({ text: marker }).expect(201);
    expectNoLeak();
  });

  it('does not leak the body of a malformed JSON request', async () => {
    await request(app.getHttpServer())
      .post('/t/echo')
      .set('Content-Type', 'application/json')
      .send(`{"text": "${marker}`)
      .expect(400);
    // Có thể không có bản ghi nào cho yêu cầu hỏng; nếu có thì không được chứa nội dung.
    for (const line of lines) {
      expect(line).not.toContain(marker);
    }
  });
});

describe('sanitizeError', () => {
  it('keeps only the error class name and HTTP status, never the message', () => {
    class RateLimitError extends Error {
      status = 429;
    }
    const out = sanitizeError(new RateLimitError('secret user text'));
    expect(out).toEqual({ errorCode: 'RateLimitError', httpStatus: 429 });
    expect(JSON.stringify(out)).not.toContain('secret');
  });

  it('handles non-error values', () => {
    expect(sanitizeError('some text')).toEqual({ errorCode: 'UnknownError' });
    expect(sanitizeError(undefined)).toEqual({ errorCode: 'UnknownError' });
  });
});

describe('JsonLogger.event', () => {
  it('drops unknown keys and non-identifier strings', () => {
    const lines: string[] = [];
    const logger = new JsonLogger((line) => lines.push(line));
    logger.event('ai_call', {
      provider: 'anthropic',
      inputTokens: 120,
      errorCode: 'has spaces and user text',
      prompt: 'user text',
    } as unknown as LogFields);
    const record = JSON.parse(lines[0]) as Record<string, unknown>;
    expect(record).toMatchObject({ event: 'ai_call', provider: 'anthropic', inputTokens: 120 });
    expect(record).not.toHaveProperty('prompt');
    expect(record).not.toHaveProperty('errorCode');
  });
});
