import { DynamicModule, Global, Module } from '@nestjs/common';
import { loadConfig } from './config.schema';

/** Token DI cho cấu hình đã kiểm tra. */
export const APP_CONFIG = Symbol('APP_CONFIG');

@Global()
@Module({})
export class ConfigModule {
  /**
   * Kiểm tra biến môi trường khi Nest dựng module: cấu hình sai thì ném ConfigValidationError
   * và ứng dụng không khởi động (fail fast). Test truyền `env` riêng để không phụ thuộc máy chạy.
   */
  static forRoot(env: NodeJS.ProcessEnv = process.env): DynamicModule {
    return {
      module: ConfigModule,
      providers: [{ provide: APP_CONFIG, useFactory: () => loadConfig(env) }],
      exports: [APP_CONFIG],
    };
  }
}
