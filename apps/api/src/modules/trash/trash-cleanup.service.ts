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
// 리뷰(2026-12-17): 맨 숫자 3_600_000을 common/time/durations의 HOUR_MS로 바꿨다
// 리뷰(2026-12-17): 이 파일 안에서만 쓰여 export를 뺐다
const TRASH_CLEANUP_INTERVAL_MS = HOUR_MS;

/** 휴지통 30일 정리 예약(저장 S-12). 지우는 일은 TrashExpiry가 한다 */
@Injectable()
export class TrashCleanup
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly expiry: TrashExpiry;
  private readonly logger = new Logger(TrashCleanup.name);
  private timer: NodeJS.Timeout | undefined;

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

  private async run(): Promise<void> {
    try {
      await this.expiry.purgeExpired(new Date());
    } catch (error) {
      this.logger.error(error, '휴지통 30일 정리 실패');
    }
  }
}
