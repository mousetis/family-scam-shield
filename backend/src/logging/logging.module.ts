import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { JsonLogger } from './json-logger';
import { LoggingInterceptor } from './logging.interceptor';

@Global()
@Module({
  providers: [
    { provide: JsonLogger, useValue: new JsonLogger() },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
  ],
  exports: [JsonLogger],
})
export class LoggingModule {}
