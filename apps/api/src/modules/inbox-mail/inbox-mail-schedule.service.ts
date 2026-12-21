import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { SECOND_MS } from '@/common/time/durations.ts';
import { InboxMailDelivery } from '@/modules/inbox-mail/inbox-mail-delivery.service.ts';

const INBOX_MAIL_INTERVAL_SECONDS = 30;

/** 보낼 메일을 찾는 주기. 가장 짧은 재시도 간격(1분)보다 짧게 둔다 */
export const INBOX_MAIL_INTERVAL_MS = INBOX_MAIL_INTERVAL_SECONDS * SECOND_MS;

/** 받은함 메일 예약 발송(P-8, 작업 큐 없음). 보내는 일은 InboxMailDelivery가 한다 */
@Injectable()
export class InboxMailSchedule
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly delivery: InboxMailDelivery;
  private readonly logger = new Logger(InboxMailSchedule.name);
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(@Inject(InboxMailDelivery) delivery: InboxMailDelivery) {
    this.delivery = delivery;
  }

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.run(), INBOX_MAIL_INTERVAL_MS);
    this.timer.unref();
  }

  onApplicationShutdown(): void {
    clearInterval(this.timer);
  }

  /** 앞선 발송이 아직 돌고 있으면 이번 차례는 건너뛴다 */
  async run(): Promise<void> {
    if (this.running) {
      return;
    }
    this.running = true;
    try {
      await this.delivery.deliverDue(new Date());
    } catch (error) {
      this.logger.error(error, '받은함 메일 예약 발송 실패');
    } finally {
      this.running = false;
    }
  }
}
