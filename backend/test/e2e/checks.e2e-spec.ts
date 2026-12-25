import request from 'supertest';
import { CAUTION_TEXT, REJECTED_MESSAGES } from '../../src/common/messages.vi';
import { CheckResult } from '../../src/common/types';
import { SafetyGuard } from '../../src/safety/safety-guard';
import { createTestApp, TestApp } from '../support/app-harness';
import { openApiValidator } from '../support/openapi';

/** T034: POST /v1/checks với FakeAnalyzer (quickstart.md mục 1, trừ hạn mức). */
const INSTALL_ID = '3f1c2b9e-8a4d-4c1e-9b2a-1d2e3f4a5b6c';
const SCAM_TEXT =
  'Vietcombank: tai khoan cua quy khach bi tam khoa. Vui long cung cap ma OTP de mo khoa ngay.';
const NORMAL_TEXT = 'Tối nay về ăn cơm nhé con';

const validateCheckResult = openApiValidator('CheckResult');
const guard = new SafetyGuard();

describe('POST /v1/checks (e2e)', () => {
  let t: TestApp;

  beforeEach(async () => {
    t = await createTestApp();
  });

  afterEach(async () => {
    await t.app.close();
  });

  const post = (body: unknown, installId: string | null = INSTALL_ID) => {
    const req = request(t.app.getHttpServer()).post('/v1/checks');
    if (installId !== null) req.set('X-Install-Id', installId);
    return req.send(body as object);
  };

  /** Phản hồi nghiệp vụ: luôn 200, khớp OpenAPI, không có cụm khẳng định an toàn. */
  const business = async (body: unknown): Promise<CheckResult> => {
    const res = await post(body).expect(200);
    expect(validateCheckResult(res.body)).toEqual([]);
    const result = res.body as CheckResult;
    for (const text of [...(result.reasons ?? []), ...(result.actions ?? []), result.message]) {
      if (text) expect(guard.containsForbidden(text)).toBe(false);
    }
    return result;
  };

  it('bank-impersonation OTP message → ok/danger with 1–3 reasons and actions', async () => {
    t.analyzer.mode = 'danger';
    const result = await business({ text: SCAM_TEXT, inputType: 'text' });
    expect(result).toMatchObject({ status: 'ok', level: 'danger', mode: 'full' });
    expect(result.reasons?.length).toBeGreaterThanOrEqual(1);
    expect(result.actions?.length).toBeGreaterThanOrEqual(1);
    expect(result.quota).toMatchObject({ fullLimit: 10 });
  });

  it('ordinary message → no_sign with caution', async () => {
    t.analyzer.mode = 'no_sign';
    const result = await business({ text: NORMAL_TEXT, inputType: 'text' });
    expect(result).toMatchObject({ status: 'ok', level: 'no_sign', caution: CAUTION_TEXT });
  });

  it('accepts text read from a screenshot', async () => {
    t.analyzer.mode = 'suspicious';
    const result = await business({ text: NORMAL_TEXT, inputType: 'image_ocr' });
    expect(result).toMatchObject({ status: 'ok', level: 'suspicious' });
  });

  it.each([
    ['empty', '', REJECTED_MESSAGES.empty],
    ['whitespace only', '   \n\t ', REJECTED_MESSAGES.empty],
    ['over 5,000 characters', 'a'.repeat(5001), REJECTED_MESSAGES.tooLong],
  ])('%s text → 200 rejected, AI not called, quota unchanged', async (_n, text, message) => {
    const result = await business({ text, inputType: 'text' });
    expect(result).toMatchObject({ status: 'rejected', message, quota: { fullRemaining: 10 } });
    expect(t.analyzer.calls).toBe(0);
  });

  it('AI timeout on an ordinary message → unavailable with caution', async () => {
    t.analyzer.mode = 'timeout';
    const result = await business({ text: NORMAL_TEXT, inputType: 'text' });
    expect(result).toMatchObject({ status: 'unavailable', caution: CAUTION_TEXT });
    expect(result.level).toBeUndefined();
  });

  it('AI error on a scam message → basic result from the rules', async () => {
    t.analyzer.mode = 'rate_limited';
    const result = await business({ text: SCAM_TEXT, inputType: 'text' });
    expect(result).toMatchObject({ status: 'ok', mode: 'basic', level: 'danger' });
  });

  describe('malformed requests → 400', () => {
    it.each([
      ['missing inputType', { text: 'abc' }],
      ['unknown inputType', { text: 'abc', inputType: 'image' }],
      ['missing text', { inputType: 'text' }],
      ['text is not a string', { text: 123, inputType: 'text' }],
      ['extra field', { text: 'abc', inputType: 'text', image: 'base64...' }],
      ['body is an array', [{ text: 'abc', inputType: 'text' }]],
    ])('%s', async (_n, body) => {
      await post(body).expect(400);
      expect(t.analyzer.calls).toBe(0);
    });

    it.each([
      ['missing', null],
      ['not a UUID', 'abc'],
      ['UUID v1, not v4', 'c232ab00-9414-11ec-b3c8-9e6bdeced846'],
    ])('X-Install-Id %s', async (_n, installId) => {
      await post({ text: 'abc', inputType: 'text' }, installId).expect(400);
      expect(t.analyzer.calls).toBe(0);
    });

    it('malformed JSON', async () => {
      await request(t.app.getHttpServer())
        .post('/v1/checks')
        .set('X-Install-Id', INSTALL_ID)
        .set('Content-Type', 'application/json')
        .send('{"text": "abc"')
        .expect(400);
    });
  });

  it('body larger than 64 KB → 413', async () => {
    await post({ text: 'a'.repeat(70 * 1024), inputType: 'text' }).expect(413);
    expect(t.analyzer.calls).toBe(0);
  });

  it('a body just under 64 KB is accepted (and rejected as too long by the service)', async () => {
    const result = await business({ text: 'a'.repeat(60 * 1024), inputType: 'text' });
    expect(result.status).toBe('rejected');
  });

  it('logs the business outcome without the content', async () => {
    t.analyzer.mode = 'danger';
    await business({ text: SCAM_TEXT, inputType: 'text' });
    const record = t.logs
      .map((l) => JSON.parse(l) as Record<string, unknown>)
      .find((r) => r.event === 'http_request');
    expect(record).toMatchObject({
      route: '/v1/checks',
      httpStatus: 200,
      inputType: 'text',
      status: 'ok',
      mode: 'full',
      riskLevel: 'danger',
      provider: 'fake',
    });
  });
});
