import { z } from 'zod';

/** Nhà cung cấp AI được hỗ trợ (contracts/ai-provider.md). */
export const AI_PROVIDERS = ['fake', 'anthropic', 'gemini'] as const;
export type AiProvider = (typeof AI_PROVIDERS)[number];

/** Các chế độ của FakeAnalyzer (T018). */
export const FAKE_MODES = [
  'danger',
  'suspicious',
  'no_sign',
  'timeout',
  'invalid',
  'rate_limited',
  'refused',
] as const;
export type FakeMode = (typeof FAKE_MODES)[number];

/** Biến môi trường để trống (`KEY=`) được coi như không đặt. */
const emptyToUndefined = (value: unknown): unknown =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const optionalString = z.preprocess(emptyToUndefined, z.string().optional());
const positiveInt = z.coerce.number().int().positive();
const nonNegativeInt = z.coerce.number().int().nonnegative();
const optionalPrice = z.preprocess(emptyToUndefined, z.coerce.number().nonnegative().optional());

const PRICE_KEYS = [
  'AI_PRICE_INPUT_PER_MTOK',
  'AI_PRICE_CACHED_INPUT_PER_MTOK',
  'AI_PRICE_OUTPUT_PER_MTOK',
] as const;

export const configSchema = z
  .object({
    PORT: z.preprocess(emptyToUndefined, positiveInt.default(3000)),
    AI_PROVIDER: z.preprocess(emptyToUndefined, z.enum(AI_PROVIDERS).default('fake')),
    ANTHROPIC_API_KEY: optionalString,
    ANTHROPIC_MODEL: z.preprocess(emptyToUndefined, z.string().default('claude-haiku-5-5')),
    GEMINI_API_KEY: optionalString,
    GEMINI_MODEL: z.preprocess(emptyToUndefined, z.string().default('gemini-3.1-flash-lite')),
    AI_TIMEOUT_MS: z.preprocess(emptyToUndefined, positiveInt.default(8000)),
    AI_PRICE_INPUT_PER_MTOK: optionalPrice,
    AI_PRICE_CACHED_INPUT_PER_MTOK: optionalPrice,
    AI_PRICE_OUTPUT_PER_MTOK: optionalPrice,
    REDIS_URL: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .regex(/^rediss?:\/\//, 'must start with redis:// or rediss://')
        .default('redis://localhost:6379'),
    ),
    QUOTA_DAILY_FULL: z.preprocess(emptyToUndefined, nonNegativeInt.default(10)),
    BUDGET_DAILY_MICRO_USD: z.preprocess(emptyToUndefined, nonNegativeInt.default(210000)),
    FAKE_MODE: z.preprocess(emptyToUndefined, z.enum(FAKE_MODES).default('danger')),
  })
  .superRefine((cfg, ctx) => {
    // contracts/ai-provider.md mục 8: thiếu khoá của nhà cung cấp đang chọn thì không khởi động.
    if (cfg.AI_PROVIDER === 'anthropic' && !cfg.ANTHROPIC_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['ANTHROPIC_API_KEY'],
        message: 'required when AI_PROVIDER=anthropic',
      });
    }
    if (cfg.AI_PROVIDER === 'gemini' && !cfg.GEMINI_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['GEMINI_API_KEY'],
        message: 'required when AI_PROVIDER=gemini',
      });
    }
    // Mục 7: giá không ghi cứng trong mã, nên nhà cung cấp thật bắt buộc có bảng giá.
    if (cfg.AI_PROVIDER !== 'fake') {
      for (const key of PRICE_KEYS) {
        if (cfg[key] === undefined) {
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: `required when AI_PROVIDER=${cfg.AI_PROVIDER}`,
          });
        }
      }
    }
  });

export type AppConfig = z.infer<typeof configSchema>;

export class ConfigValidationError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid environment configuration: ${problems.join('; ')}`);
    this.name = 'ConfigValidationError';
  }
}

/**
 * Kiểm tra biến môi trường. Thông báo lỗi chỉ nêu tên biến và lý do,
 * không bao giờ chứa giá trị (có thể là khoá bí mật).
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const result = configSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => {
      const key = issue.path.join('.') || '(root)';
      const reason = issue.code === 'custom' ? issue.message : `invalid value (${issue.code})`;
      return `${key}: ${reason}`;
    });
    throw new ConfigValidationError(problems);
  }
  return result.data;
}
