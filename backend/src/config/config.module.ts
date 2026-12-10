import { DynamicModule, Global, Module } from '@nestjs/common';
import { AppConfig, loadConfig } from './config.schema';

/** Token DI cho cấu hình đã kiểm tra. */
export const APP_CONFIG = Symbol('APP_CONFIG');

@Global()
@Module({})
export class ConfigModule {
  /**
   * Kiểm tra biến môi trường ngay khi dựng module: cấu hình sai thì ném lỗi và ứng dụng
   * không khởi động (fail fast). Test truyền `env` riêng để không phụ thuộc máy chạy.
   */
  static forRoot(env: NodeJS.ProcessEnv = process.env): DynamicModule {
    const config: AppConfig = loadConfig(env);
    return {
      module: ConfigModule,
      providers: [{ provide: APP_CONFIG, useValue: config }],
      exports: [APP_CONFIG],
    };
  }
}
