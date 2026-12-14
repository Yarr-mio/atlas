import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { TrashService } from '@/modules/trash/trash.service.ts';

/** 30일 정리를 도는 주기 */
export const TRASH_CLEANUP_INTERVAL_MS = 3_600_000;

/** 휴지통 30일 정리 예약(저장 S-12). 지우는 일은 TrashService.purgeExpired가 한다 */
@Injectable()
export class TrashCleanup implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly trash: TrashService;
  private readonly logger = new Logger(TrashCleanup.name);
  private timer: NodeJS.Timeout | undefined;

  constructor(@Inject(TrashService) trash: TrashService) {
    this.trash = trash;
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
      await this.trash.purgeExpired(new Date());
    } catch (error) {
      this.logger.error(error, '휴지통 30일 정리 실패');
    }
  }
}
