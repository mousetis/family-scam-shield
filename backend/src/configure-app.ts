import { INestApplication } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';

/** contracts/checks-api.openapi.yaml: thân yêu cầu lớn hơn 64 KB → 413. */
export const MAX_BODY = '64kb';

/** Cấu hình dùng chung cho main.ts và test e2e. Phải gọi trước `app.init()`/`app.listen()`. */
export function configureApp(app: INestApplication): void {
  (app as NestExpressApplication).useBodyParser('json', { limit: MAX_BODY });
}
