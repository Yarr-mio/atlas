import { HttpStatus } from '@nestjs/common';
import { InMemoryTokenBucket } from '@/mcp/core/rate-limiter.ts';
import { OAuthProtocolError } from '@/modules/oauth/oauth-error.ts';

/** 액세스 토큰은 1시간 가므로 정상 앱은 넘지 않는다 */
const REFRESH_RATE_RULE = { capacity: 10, refillPerMinute: 10 } as const;

/** 앱 연결 하나가 토큰을 새로 받는 횟수를 제한한다 */
export class RefreshLimiter {
  private readonly limiter = new InMemoryTokenBucket();

  /** 리프레시 토큰을 쓰기 전에 부른다. 그래야 막힌 앱이 쓰던 토큰으로 나중에 다시 시도할 수 있다 */
  async assertAllowed(connectionId: string): Promise<void> {
    const { allowed } = await this.limiter.consume(
      connectionId,
      REFRESH_RATE_RULE,
    );
    if (!allowed) {
      throw new OAuthProtocolError(
        'temporarily_unavailable',
        '토큰을 너무 자주 새로 받고 있습니다. 잠시 후 다시 시도하세요.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
