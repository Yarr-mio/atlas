import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { HOUR_MS } from '@/common/time/durations.ts';
import { InboxExpiry } from '@/modules/inbox/inbox-expiry.service.ts';

/** 90일 정리를 도는 주기 */
const INBOX_CLEANUP_INTERVAL_MS = HOUR_MS;

/** 받은함 90일 정리 예약(P-8, 휴지통 정리와 같은 방식). 지우는 일은 InboxExpiry가 한다 */
@Injectable()
export class InboxCleanup
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly expiry: InboxExpiry;
  private readonly logger = new Logger(InboxCleanup.name);
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(@Inject(InboxExpiry) expiry: InboxExpiry) {
    this.expiry = expiry;
  }

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.run(), INBOX_CLEANUP_INTERVAL_MS);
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
      this.logger.error(error, '받은함 90일 정리 실패');
    } finally {
      this.running = false;
    }
  }
}
