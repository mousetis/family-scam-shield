import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { load } from 'js-yaml';

const SPEC_PATH = join(
  __dirname,
  '../../../specs/001-scam-check-mvp/contracts/checks-api.openapi.yaml',
);

/**
 * Trình kiểm tra dựng từ chính file OpenAPI của contract (OpenAPI 3.1 = JSON Schema 2020-12),
 * để phản hồi thật được so với contract chứ không với một bản chép lại.
 */
export function openApiValidator(schemaName: string): (value: unknown) => string[] {
  const doc = load(readFileSync(SPEC_PATH, 'utf8')) as Record<string, unknown>;
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  addFormats(ajv);
  ajv.addSchema({ ...doc, $id: 'openapi.json' });
  const validate = ajv.getSchema(`openapi.json#/components/schemas/${schemaName}`);
  if (!validate) throw new Error(`schema ${schemaName} not found in OpenAPI`);
  return (value: unknown) =>
    validate(value)
      ? []
      : (validate.errors ?? []).map((e) => `${e.instancePath} ${e.message ?? ''}`);
}
