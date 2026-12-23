import { Inject, Injectable } from '@nestjs/common';
import { RealtimeBus } from '@/infra/realtime/index.ts';
import { QaTcLiveDocuments } from '@/modules/qa-case/qa-tc-live.ts';

/** 상세 서비스가 쓰는 실시간과 TC 저장 포트 */
@Injectable()
export class QaBugDetailSupport {
  readonly events: RealtimeBus;
  readonly live: QaTcLiveDocuments;

  constructor(
    @Inject(RealtimeBus) events: RealtimeBus,
    @Inject(QaTcLiveDocuments) live: QaTcLiveDocuments,
  ) {
    this.events = events;
    this.live = live;
  }
}
