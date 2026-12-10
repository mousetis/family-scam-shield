import { LoggerService } from '@nestjs/common';

/**
 * Danh sách khoá được phép xuất hiện trong log (research R9). Mọi khoá khác bị bỏ.
 * Thân yêu cầu/phản hồi và thông điệp lỗi không bao giờ được ghi (Hiến pháp Nguyên tắc II).
 */
export const ALLOWED_LOG_KEYS = [
  'ts',
  'severity',
  'event',
  'context',
  'message', // chỉ cho thông điệp của framework Nest, xem FRAMEWORK_CONTEXTS
  'requestId',
  'method',
  'route',
  'httpStatus',
  'status',
  'inputType',
  'mode',
  'riskLevel',
  'provider',
  'latencyMs',
  'inputTokens',
  'cachedInputTokens',
  'outputTokens',
  'costMicroUsd',
  'errorCode',
] as const;

export type LogKey = (typeof ALLOWED_LOG_KEYS)[number];
export type LogValue = string | number | boolean;
/** Trường do mã ứng dụng truyền vào; `message` chỉ dành cho framework. */
export type LogFields = Partial<Record<Exclude<LogKey, 'message'>, LogValue>>;
export type LogSeverity = 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';
export type LogSink = (line: string) => void;

/**
 * Chuỗi giá trị chỉ được là định danh ngắn (không khoảng trắng), nên không thể chứa câu chữ
 * của người dùng dù lập trình viên lỡ truyền vào.
 */
const IDENTIFIER = /^[A-Za-z0-9_.:/@+-]{1,64}$/;

/** Ngữ cảnh của chính Nest mà thông điệp không chứa dữ liệu người dùng. */
const FRAMEWORK_CONTEXTS = new Set([
  'NestFactory',
  'NestApplication',
  'InstanceLoader',
  'RoutesResolver',
  'RouterExplorer',
]);

const ALLOWED = new Set<string>(ALLOWED_LOG_KEYS);

function sanitizeFields(fields: Record<string, unknown>): Record<string, LogValue> {
  const out: Record<string, LogValue> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (!ALLOWED.has(key) || key === 'message') continue;
    if (typeof value === 'number' && Number.isFinite(value)) out[key] = value;
    else if (typeof value === 'boolean') out[key] = value;
    else if (typeof value === 'string' && IDENTIFIER.test(value)) out[key] = value;
  }
  return out;
}

/**
 * Làm sạch lỗi (kể cả lỗi SDK của nhà cung cấp AI): chỉ giữ tên lớp lỗi và mã HTTP.
 * Thông điệp lỗi có thể chứa nội dung người dùng nên luôn bị bỏ.
 */
export function sanitizeError(err: unknown): { errorCode: string; httpStatus?: number } {
  if (!(err instanceof Error)) return { errorCode: 'UnknownError' };
  const name = err.constructor?.name || err.name;
  const errorCode = IDENTIFIER.test(name) ? name : 'Error';
  const candidate = err as { status?: unknown; getStatus?: unknown };
  let httpStatus: unknown = candidate.status;
  if (typeof candidate.getStatus === 'function') {
    httpStatus = (candidate.getStatus as () => unknown).call(err);
  }
  return typeof httpStatus === 'number' && Number.isInteger(httpStatus)
    ? { errorCode, httpStatus }
    : { errorCode };
}

/** Logger JSON một dòng ra stdout, định dạng Cloud Logging. */
export class JsonLogger implements LoggerService {
  constructor(private readonly sink: LogSink = (line) => process.stdout.write(`${line}\n`)) {}

  /** Ghi một sự kiện có cấu trúc; khoá và giá trị không hợp lệ bị bỏ. */
  event(event: string, fields: LogFields = {}, severity: LogSeverity = 'INFO'): void {
    this.write({ ...sanitizeFields(fields), event, severity });
  }

  log(message: unknown, ...optionalParams: unknown[]): void {
    this.fromFramework('INFO', message, optionalParams);
  }

  error(message: unknown, ...optionalParams: unknown[]): void {
    this.fromFramework('ERROR', message, optionalParams);
  }

  warn(message: unknown, ...optionalParams: unknown[]): void {
    this.fromFramework('WARNING', message, optionalParams);
  }

  debug(message: unknown, ...optionalParams: unknown[]): void {
    this.fromFramework('DEBUG', message, optionalParams);
  }

  verbose(message: unknown, ...optionalParams: unknown[]): void {
    this.fromFramework('DEBUG', message, optionalParams);
  }

  fatal(message: unknown, ...optionalParams: unknown[]): void {
    this.fromFramework('CRITICAL', message, optionalParams);
  }

  /**
   * Thông điệp đi qua LoggerService của Nest. Chỉ giữ chữ khi đến từ ngữ cảnh khởi động của
   * framework ở mức INFO; mọi trường hợp khác (gồm lỗi và stack) chỉ ghi ngữ cảnh.
   */
  private fromFramework(severity: LogSeverity, message: unknown, params: unknown[]): void {
    const last = params.at(-1);
    const context = typeof last === 'string' && IDENTIFIER.test(last) ? last : undefined;
    const record: Record<string, LogValue> = { event: 'framework_log', severity };
    if (context) record.context = context;
    if (
      severity === 'INFO' &&
      context &&
      FRAMEWORK_CONTEXTS.has(context) &&
      typeof message === 'string'
    ) {
      record.message = message.slice(0, 200);
    }
    this.write(record);
  }

  private write(record: Record<string, LogValue>): void {
    this.sink(JSON.stringify({ ts: new Date().toISOString(), ...record }));
  }
}
