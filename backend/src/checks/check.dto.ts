import { z } from 'zod';
import { INPUT_TYPES } from '../common/types';

/**
 * DTO cho POST /v1/checks (data-model.md CheckRequest, contracts/checks-api.openapi.yaml).
 * Độ dài `text` KHÔNG kiểm tra ở đây: service trả 200 với status=rejected (T040).
 */
export const checkRequestSchema = z.strictObject({
  text: z.string(),
  inputType: z.enum(INPUT_TYPES),
});
export type CheckRequestDto = z.infer<typeof checkRequestSchema>;

/** UUID v4 ẩn danh từ header X-Install-Id. */
export const INSTALL_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
