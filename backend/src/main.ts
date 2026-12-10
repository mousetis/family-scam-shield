import './load-env';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  await app.listen(process.env.PORT ?? 3000);
}

bootstrap().catch(() => {
  // Không in chi tiết lỗi ở đây: logger có danh sách trường cho phép được thêm ở T016.
  process.exitCode = 1;
});
