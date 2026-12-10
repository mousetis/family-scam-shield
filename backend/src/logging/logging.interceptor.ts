import { randomUUID } from 'node:crypto';
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';
import { JsonLogger, LogFields, sanitizeError } from './json-logger';
import { RequestLogContext } from './request-log-context';

/**
 * Ghi đúng một bản ghi cho mỗi yêu cầu HTTP, chỉ gồm các trường trong danh sách cho phép
 * (research R9). Không bao giờ đọc thân yêu cầu, thân phản hồi hay thông điệp lỗi.
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger: JsonLogger) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();

    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const startedAt = performance.now();
    // Dùng mẫu route (ví dụ /v1/checks), không dùng URL thật vì query có thể chứa dữ liệu.
    const route = (req.route as { path?: unknown } | undefined)?.path;
    const fields: LogFields = {
      requestId: randomUUID(),
      method: req.method,
      route: typeof route === 'string' ? route : 'unmatched',
    };

    res.once('finish', () => {
      this.logger.event('http_request', {
        ...fields,
        httpStatus: res.statusCode,
        latencyMs: Math.round(performance.now() - startedAt),
      });
    });

    return new Observable((subscriber) =>
      RequestLogContext.run(fields, () =>
        next
          .handle()
          .pipe(
            tap({
              error: (err: unknown) => {
                fields.errorCode = sanitizeError(err).errorCode;
              },
            }),
          )
          .subscribe(subscriber),
      ),
    );
  }
}
