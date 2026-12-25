import { z } from 'zod';
import {
  AnalyzerVerdict,
  CONFIDENCE_LEVELS,
  RISK_LEVELS,
  SCAM_CATEGORIES,
} from '../../common/types';

/**
 * JSON schema đầu ra dùng chung (data-model.md AnalyzerVerdict), gửi cho nhà cung cấp qua
 * structured outputs. Chỉ dùng từ khoá được hỗ trợ: giới hạn số phần tử và độ dài được kiểm tra
 * lại ở server bằng `verdictSchema` (contracts/ai-provider.md mục 6).
 */
export const VERDICT_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['level', 'category', 'reasons', 'actions', 'confidence'],
  properties: {
    level: { type: 'string', enum: [...RISK_LEVELS] },
    category: { enum: [...SCAM_CATEGORIES, null] },
    reasons: {
      type: 'array',
      description: '1–3 lý do, mỗi lý do tối đa 160 ký tự',
      items: { type: 'string' },
    },
    actions: {
      type: 'array',
      description: '1–3 việc nên làm, mỗi việc tối đa 160 ký tự',
      items: { type: 'string' },
    },
    confidence: { type: 'string', enum: [...CONFIDENCE_LEVELS] },
  },
};

const line = z
  .string()
  .max(160)
  .refine((s) => s.trim().length > 0);

/** Kiểm tra lại ở server, chặt hơn JSON schema. */
export const verdictSchema = z.strictObject({
  level: z.enum(RISK_LEVELS),
  category: z.enum(SCAM_CATEGORIES).nullable(),
  reasons: z.array(line).min(1).max(3),
  actions: z.array(line).min(1).max(3),
  confidence: z.enum(CONFIDENCE_LEVELS),
});

/** Sai schema thì trả `null` (adapter báo `invalid_output`), không cố sửa. */
export function parseVerdict(raw: unknown): AnalyzerVerdict | null {
  const result = verdictSchema.safeParse(raw);
  return result.success ? result.data : null;
}
