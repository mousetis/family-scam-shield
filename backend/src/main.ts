import './load-env';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfigValidationError } from './config/config.schema';
import { configureApp } from './configure-app';
import { JsonLogger, sanitizeError } from './logging/json-logger';

const logger = new JsonLogger();

async function bootstrap(): Promise<void> {
  // Dùng JsonLogger ngay từ đầu để cả log khởi động cũng chỉ có trường cho phép.
  const app = await NestFactory.create(AppModule, { logger, abortOnError: false });
  configureApp(app);
  await app.listen(process.env.PORT ?? 3000);
}

bootstrap().catch((err: unknown) => {
  if (err instanceof ConfigValidationError) {
    // Chỉ chứa tên biến và lý do, không chứa giá trị (config.schema.ts).
    process.stderr.write(`${err.message}\n`);
  }
  logger.event('startup_failed', sanitizeError(err), 'CRITICAL');
  process.exitCode = 1;
});
