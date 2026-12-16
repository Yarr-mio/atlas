import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { HOUR_MS } from '@/common/time/durations.ts';
import { TrashExpiry } from '@/modules/trash/trash-expiry.service.ts';

/** 30일 정리를 도는 주기 */
const TRASH_CLEANUP_INTERVAL_MS = HOUR_MS;

/** 휴지통 30일 정리 예약(저장 S-12). 지우는 일은 TrashExpiry가 한다 */
@Injectable()
export class TrashCleanup
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly expiry: TrashExpiry;
  private readonly logger = new Logger(TrashCleanup.name);
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(@Inject(TrashExpiry) expiry: TrashExpiry) {
    this.expiry = expiry;
  }

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.run(), TRASH_CLEANUP_INTERVAL_MS);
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
      this.logger.error(error, '휴지통 30일 정리 실패');
    } finally {
      this.running = false;
    }
  }
}
