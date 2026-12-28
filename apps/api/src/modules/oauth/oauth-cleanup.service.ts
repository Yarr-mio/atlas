import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { HOUR_MS } from '@/common/time/durations.ts';
import { OAuthExpiry } from '@/modules/oauth/oauth-expiry.service.ts';

/** 만료된 OAuth 행 정리를 도는 주기 */
const OAUTH_CLEANUP_INTERVAL_MS = HOUR_MS;

/** 만료된 OAuth 행 정리 예약(휴지통 · 받은함 정리와 같은 방식). 지우는 일은 OAuthExpiry가 한다 */
@Injectable()
export class OAuthCleanup
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly expiry: OAuthExpiry;
  private readonly logger = new Logger(OAuthCleanup.name);
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(@Inject(OAuthExpiry) expiry: OAuthExpiry) {
    this.expiry = expiry;
  }

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.run(), OAUTH_CLEANUP_INTERVAL_MS);
    this.timer.unref();
  }

  onApplicationShutdown(): void {
    clearInterval(this.timer);
  }

  /** 앞선 정리가 아직 돌고 있으면 이번 차례는 건너뛴다 */
  async run(): Promise<void> {
    if (this.running) {
      return;
    }
    this.running = true;
    try {
      await this.expiry.purgeExpired(new Date());
    } catch (error) {
      this.logger.error(error, '만료된 OAuth 행 정리 실패');
    } finally {
      this.running = false;
    }
  }
}
