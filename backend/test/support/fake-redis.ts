import type { RedisStore } from '../../src/redis/redis.module';

/** Cài đặt JS của một script Lua, chạy đồng bộ nên nguyên tử như trên Redis thật. */
export type FakeScript = (redis: FakeRedis, keys: string[], args: string[]) => unknown;

interface Entry {
  value: string;
  /** Mốc hết hạn theo đồng hồ giả (ms), hoặc undefined nếu không hết hạn. */
  expiresAt?: number;
}

/**
 * Redis giả lập trong bộ nhớ cho test (Hiến pháp Nguyên tắc IV: test chạy không cần mạng).
 * Script Lua được giả lập bằng hàm JS đăng ký qua `defineScript`.
 */
export class FakeRedis implements RedisStore {
  private readonly data = new Map<string, Entry>();
  private readonly scripts = new Map<string, FakeScript>();
  /** Đồng hồ giả (ms); test đổi giá trị này để mô phỏng thời gian trôi. */
  now = Date.now();
  quitCalled = false;

  defineScript(source: string, impl: FakeScript): void {
    this.scripts.set(source, impl);
  }

  advance(ms: number): void {
    this.now += ms;
  }

  /** Toàn bộ khoá và giá trị còn hạn, để test quyền riêng tư tìm chuỗi đánh dấu. */
  dump(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const key of this.data.keys()) {
      const entry = this.live(key);
      if (entry) out[key] = entry.value;
    }
    return out;
  }

  // --- Đồng bộ, dùng trong cài đặt script ---

  getSync(key: string): string | null {
    return this.live(key)?.value ?? null;
  }

  setSync(key: string, value: string | number, ttlSeconds?: number): void {
    this.data.set(key, {
      value: String(value),
      expiresAt: ttlSeconds === undefined ? undefined : this.now + ttlSeconds * 1000,
    });
  }

  incrbySync(key: string, increment: number): number {
    const entry = this.live(key);
    const current = entry ? Number(entry.value) : 0;
    if (!Number.isInteger(current)) {
      throw new Error('ERR value is not an integer or out of range');
    }
    const next = current + increment;
    this.data.set(key, { value: String(next), expiresAt: entry?.expiresAt });
    return next;
  }

  expireSync(key: string, seconds: number): number {
    const entry = this.live(key);
    if (!entry) return 0;
    entry.expiresAt = this.now + seconds * 1000;
    return 1;
  }

  ttlSync(key: string): number {
    const entry = this.live(key);
    if (!entry) return -2;
    if (entry.expiresAt === undefined) return -1;
    return Math.ceil((entry.expiresAt - this.now) / 1000);
  }

  // --- RedisStore ---

  get(key: string): Promise<string | null> {
    return Promise.resolve(this.getSync(key));
  }

  set(key: string, value: string | number, mode: 'EX', seconds: number): Promise<'OK'> {
    void mode;
    this.setSync(key, value, seconds);
    return Promise.resolve('OK');
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  async incrby(key: string, increment: number): Promise<number> {
    return this.incrbySync(key, increment);
  }

  expire(key: string, seconds: number): Promise<number> {
    return Promise.resolve(this.expireSync(key, seconds));
  }

  ttl(key: string): Promise<number> {
    return Promise.resolve(this.ttlSync(key));
  }

  del(...keys: string[]): Promise<number> {
    let removed = 0;
    for (const key of keys) {
      if (this.live(key)) removed += 1;
      this.data.delete(key);
    }
    return Promise.resolve(removed);
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  async eval(
    script: string,
    numKeys: number,
    ...keysAndArgs: (string | number)[]
  ): Promise<unknown> {
    const impl = this.scripts.get(script);
    if (!impl) throw new Error('NOSCRIPT script not defined in FakeRedis');
    const all = keysAndArgs.map(String);
    return impl(this, all.slice(0, numKeys), all.slice(numKeys));
  }

  quit(): Promise<'OK'> {
    this.quitCalled = true;
    return Promise.resolve('OK');
  }

  private live(key: string): Entry | undefined {
    const entry = this.data.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt !== undefined && entry.expiresAt <= this.now) {
      this.data.delete(key);
      return undefined;
    }
    return entry;
  }
}
