import { Inject, Injectable, Optional } from '@nestjs/common';

export const MCP_TOKEN_READ_PER_MIN = 120;
export const MCP_TOKEN_WRITE_PER_MIN = 30;
export const MCP_WORKSPACE_WRITE_PER_MIN = 300;
/** 사용자당 분당 `/mcp` 요청 수. 도구 한도(읽기 120 · 쓰기 30)를 다 쓰는 에이전트 둘을 함께 돌려도 남는다 */
export const MCP_USER_REQUEST_PER_MIN = 300;
/** 한 HTTP 요청에 묶어 보낼 수 있는 JSON-RPC 메시지 수 */
export const MCP_BATCH_MAX = 10;
const MS_PER_MINUTE = 60_000;
const STALE_WINDOW_MULTIPLIER = 2;
const SWEEP_THRESHOLD = 1000;

export interface RateLimitRule {
  readonly capacity: number;
  readonly refillPerMinute: number;
}

export interface RateLimitResult {
  readonly allowed: boolean;
  readonly retryAfterMs: number;
}

/** 비동기 사용량 제한 인터페이스. 서버 2대 이상 확장 시 Redis 구현체로 교체한다 */
export interface RateLimiter {
  consume(
    key: string,
    rule: RateLimitRule,
    cost?: number,
  ): Promise<RateLimitResult>;
}

export const RATE_LIMITER = Symbol('RATE_LIMITER');
export const RATE_LIMIT_CLOCK = Symbol('RATE_LIMIT_CLOCK');

export const McpRateRules = {
  userRequest: {
    capacity: MCP_USER_REQUEST_PER_MIN,
    refillPerMinute: MCP_USER_REQUEST_PER_MIN,
  },
  tokenRead: {
    capacity: MCP_TOKEN_READ_PER_MIN,
    refillPerMinute: MCP_TOKEN_READ_PER_MIN,
  },
  tokenWrite: {
    capacity: MCP_TOKEN_WRITE_PER_MIN,
    refillPerMinute: MCP_TOKEN_WRITE_PER_MIN,
  },
  workspaceWrite: {
    capacity: MCP_WORKSPACE_WRITE_PER_MIN,
    refillPerMinute: MCP_WORKSPACE_WRITE_PER_MIN,
  },
} as const satisfies Record<string, RateLimitRule>;

interface Bucket {
  tokens: number;
  updatedAt: number;
}

@Injectable()
export class InMemoryTokenBucket implements RateLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private readonly now: () => number;

  constructor(
    @Optional() @Inject(RATE_LIMIT_CLOCK) now: () => number = () => Date.now(),
  ) {
    this.now = now;
  }

  consume(
    key: string,
    rule: RateLimitRule,
    cost = 1,
  ): Promise<RateLimitResult> {
    const timestamp = this.now();
    this.maybeSweep(timestamp);

    const refillPerMs = rule.refillPerMinute / MS_PER_MINUTE;
    const existing = this.buckets.get(key);
    const refilled = existing
      ? Math.min(
          rule.capacity,
          existing.tokens + (timestamp - existing.updatedAt) * refillPerMs,
        )
      : rule.capacity;

    if (refilled < cost) {
      const deficit = cost - refilled;
      const retryAfterMs = Math.ceil(deficit / refillPerMs);
      this.buckets.set(key, { tokens: refilled, updatedAt: timestamp });
      return Promise.resolve({ allowed: false, retryAfterMs });
    }

    this.buckets.set(key, { tokens: refilled - cost, updatedAt: timestamp });
    return Promise.resolve({ allowed: true, retryAfterMs: 0 });
  }

  private maybeSweep(timestamp: number): void {
    if (this.buckets.size < SWEEP_THRESHOLD) {
      return;
    }
    const staleBefore = timestamp - MS_PER_MINUTE * STALE_WINDOW_MULTIPLIER;
    for (const [key, bucket] of this.buckets.entries()) {
      if (bucket.updatedAt < staleBefore) {
        this.buckets.delete(key);
      }
    }
  }
}
