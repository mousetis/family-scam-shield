import { Global, Inject, Injectable, Module, OnApplicationShutdown } from '@nestjs/common';
import { Redis } from 'ioredis';
import { APP_CONFIG } from '../config/config.module';
import { AppConfig } from '../config/config.schema';
import { JsonLogger, sanitizeError } from '../logging/json-logger';

/**
 * Tập lệnh Redis mà backend dùng (bộ đếm lượt và ngân sách, data-model.md QuotaCounter và
 * DailyBudget). Giữ tối thiểu để bộ giả lập trong test (test/support/fake-redis.ts) cài được đủ.
 * Không bao giờ lưu nội dung người dùng vào Redis.
 */
export interface RedisStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string | number, mode: 'EX', seconds: number): Promise<unknown>;
  incrby(key: string, increment: number): Promise<number>;
  expire(key: string, seconds: number): Promise<number>;
  ttl(key: string): Promise<number>;
  del(...keys: string[]): Promise<number>;
  /** Chạy script Lua nguyên tử (đọc, kiểm tra, tăng, đặt hạn trong một lệnh). */
  eval(script: string, numKeys: number, ...keysAndArgs: (string | number)[]): Promise<unknown>;
  quit(): Promise<unknown>;
}

/** Token DI cho kết nối Redis. */
export const REDIS = Symbol('REDIS');

/**
 * Tạo kết nối từ REDIS_URL. `rediss://` (Upstash) tự bật TLS.
 * Kết nối lười: khởi động và /healthz không phụ thuộc Redis.
 */
export function createRedisClient(url: string, logger: JsonLogger): RedisStore {
  const client = new Redis(url, {
    lazyConnect: true,
    connectTimeout: 3000,
    // Không xếp hàng lệnh chờ quá lâu: lỗi nhanh để CheckService xuống cấp an toàn.
    maxRetriesPerRequest: 1,
    enableOfflineQueue: true,
  });
  // Bắt buộc có listener để lỗi kết nối không làm sập tiến trình. Không ghi thông điệp lỗi vì
  // có thể chứa địa chỉ máy chủ; REDIS_URL có mật khẩu nên không bao giờ được ghi.
  client.on('error', (err: unknown) => {
    logger.event('redis_error', sanitizeError(err), 'ERROR');
  });
  return client;
}

@Injectable()
class RedisLifecycle implements OnApplicationShutdown {
  constructor(@Inject(REDIS) private readonly redis: RedisStore) {}

  async onApplicationShutdown(): Promise<void> {
    try {
      await this.redis.quit();
    } catch {
      // Đang tắt: bỏ qua lỗi đóng kết nối.
    }
  }
}

@Global()
@Module({
  providers: [
    {
      provide: REDIS,
      inject: [APP_CONFIG, JsonLogger],
      useFactory: (config: AppConfig, logger: JsonLogger) =>
        createRedisClient(config.REDIS_URL, logger),
    },
    RedisLifecycle,
  ],
  exports: [REDIS],
})
export class RedisModule {}
