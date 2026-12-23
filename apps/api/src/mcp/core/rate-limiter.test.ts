import { describe, expect, it } from 'vitest';
import { InMemoryTokenBucket } from '@/mcp/core/rate-limiter.ts';

describe('InMemoryTokenBucket', () => {
  it('용량 안의 요청은 통과하고 초과하면 retryAfterMs를 돌려준다', async () => {
    let clock = 0;
    const limiter = new InMemoryTokenBucket(() => clock);
    const rule = { capacity: 2, refillPerMinute: 60 };

    expect((await limiter.consume('k', rule)).allowed).toBe(true);
    expect((await limiter.consume('k', rule)).allowed).toBe(true);

    const blocked = await limiter.consume('k', rule);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);

    clock += 1000;
    expect((await limiter.consume('k', rule)).allowed).toBe(true);
  });

  it('키가 다르면 독립 버킷으로 센다', async () => {
    const limiter = new InMemoryTokenBucket(() => 0);
    const rule = { capacity: 1, refillPerMinute: 60 };

    expect((await limiter.consume('a', rule)).allowed).toBe(true);
    expect((await limiter.consume('b', rule)).allowed).toBe(true);
    expect((await limiter.consume('a', rule)).allowed).toBe(false);
  });
});
