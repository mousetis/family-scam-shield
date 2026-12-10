import { JsonLogger } from '../../src/logging/json-logger';
import { createRedisClient } from '../../src/redis/redis.module';
import { FakeRedis } from '../support/fake-redis';

describe('FakeRedis', () => {
  it('increments counters and expires keys on the fake clock', async () => {
    const redis = new FakeRedis();
    expect(await redis.incrby('q:a:2026-12-10', 1)).toBe(1);
    expect(await redis.incrby('q:a:2026-12-10', 2)).toBe(3);
    expect(await redis.ttl('q:a:2026-12-10')).toBe(-1);
    expect(await redis.expire('q:a:2026-12-10', 48 * 3600)).toBe(1);
    expect(await redis.ttl('q:a:2026-12-10')).toBe(48 * 3600);
    redis.advance(48 * 3600 * 1000);
    expect(await redis.get('q:a:2026-12-10')).toBeNull();
    expect(await redis.ttl('q:a:2026-12-10')).toBe(-2);
  });

  it('supports set with EX, del and dump', async () => {
    const redis = new FakeRedis();
    await redis.set('b:2026-12-10', 500, 'EX', 10);
    expect(redis.dump()).toEqual({ 'b:2026-12-10': '500' });
    expect(await redis.del('b:2026-12-10', 'missing')).toBe(1);
    expect(redis.dump()).toEqual({});
  });

  it('runs registered scripts atomically and rejects unknown ones', async () => {
    const redis = new FakeRedis();
    const script = 'return redis.call("INCRBY", KEYS[1], ARGV[1])';
    redis.defineScript(script, (r, keys, args) => r.incrbySync(keys[0], Number(args[0])));
    expect(await redis.eval(script, 1, 'k', 5)).toBe(5);
    await expect(redis.eval('other', 0)).rejects.toThrow(/NOSCRIPT/);
  });

  it('rejects incrby on a non-integer value', async () => {
    const redis = new FakeRedis();
    await redis.set('k', 'abc', 'EX', 10);
    await expect(redis.incrby('k', 1)).rejects.toThrow(/not an integer/);
  });
});

describe('createRedisClient', () => {
  it('connects lazily so startup does not need Redis', async () => {
    const lines: string[] = [];
    const client = createRedisClient(
      'redis://:p4ssw0rd@127.0.0.1:1',
      new JsonLogger((l) => lines.push(l)),
    );
    // Không có lệnh nào được gửi nên chưa có kết nối và chưa có lỗi.
    expect(lines).toEqual([]);
    await client.quit().catch(() => undefined);
    for (const line of lines) expect(line).not.toContain('p4ssw0rd');
  });
});
