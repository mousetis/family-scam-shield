import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { FakeMode } from '../../src/config/config.schema';
import { createTestApp, TestApp } from '../support/app-harness';

/**
 * T035 (SC-006): một chuỗi đánh dấu ngẫu nhiên gửi qua /v1/checks ở mọi nhánh không được xuất
 * hiện trong log đã ghi hay trong Redis (giả lập).
 */
const INSTALL_ID = '3f1c2b9e-8a4d-4c1e-9b2a-1d2e3f4a5b6c';
const SCAM = 'Vietcombank: tai khoan cua quy khach bi tam khoa. Vui long cung cap ma OTP.';
const NORMAL = 'Tối nay về ăn cơm nhé con';

describe('privacy: content never reaches logs or Redis (e2e)', () => {
  let t: TestApp;
  let marker: string;

  beforeEach(async () => {
    t = await createTestApp();
    marker = `MARKER-${randomUUID()}`;
  });

  afterEach(async () => {
    await t.app.close();
  });

  const expectNoLeak = (): void => {
    expect(t.logs.length).toBeGreaterThan(0);
    for (const line of t.logs) expect(line).not.toContain(marker);
    expect(JSON.stringify(t.redis.dump())).not.toContain(marker);
  };

  it.each<[string, FakeMode, () => string, string]>([
    ['ok', 'danger', () => `${SCAM} ${marker}`, 'ok'],
    ['basic', 'timeout', () => `${SCAM} ${marker}`, 'ok'],
    ['unavailable', 'timeout', () => `${NORMAL} ${marker}`, 'unavailable'],
    ['unavailable (invalid AI output)', 'invalid', () => `${NORMAL} ${marker}`, 'unavailable'],
    ['rejected', 'danger', () => `${marker} ${'a'.repeat(5001)}`, 'rejected'],
  ])('%s branch', async (_name, mode, text, status) => {
    t.analyzer.mode = mode;
    const res = await request(t.app.getHttpServer())
      .post('/v1/checks')
      .set('X-Install-Id', INSTALL_ID)
      .send({ text: text(), inputType: 'text' })
      .expect(200);
    expect(res.body).toMatchObject({ status });
    expectNoLeak();
  });

  it('400 branch (invalid request)', async () => {
    await request(t.app.getHttpServer())
      .post('/v1/checks')
      .set('X-Install-Id', INSTALL_ID)
      .send({ text: marker, inputType: 'unknown' })
      .expect(400);
    expectNoLeak();
  });

  it('a marker in the install id header is not logged either', async () => {
    await request(t.app.getHttpServer())
      .post('/v1/checks')
      .set('X-Install-Id', marker)
      .send({ text: NORMAL, inputType: 'text' })
      .expect(400);
    expectNoLeak();
  });
});
