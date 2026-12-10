import { AsyncLocalStorage } from 'node:async_hooks';
import { LogFields } from './json-logger';

const storage = new AsyncLocalStorage<LogFields>();

/**
 * Trường log gắn với yêu cầu hiện tại. Service ghi thêm thông tin (loại đầu vào, chế độ, mức,
 * số token...) và LoggingInterceptor ghi một bản ghi duy nhất khi yêu cầu kết thúc.
 * Khoá không nằm trong danh sách cho phép sẽ bị JsonLogger bỏ đi.
 */
export const RequestLogContext = {
  run<T>(fields: LogFields, fn: () => T): T {
    return storage.run(fields, fn);
  },

  /** Gộp thêm trường vào ngữ cảnh hiện tại; ngoài một yêu cầu thì không làm gì. */
  set(fields: LogFields): void {
    const current = storage.getStore();
    if (current) Object.assign(current, fields);
  },

  get(): LogFields | undefined {
    return storage.getStore();
  },
};
