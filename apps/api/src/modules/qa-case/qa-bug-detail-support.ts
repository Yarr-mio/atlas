import { Inject, Injectable } from '@nestjs/common';
import { RealtimeBus } from '@/infra/realtime/index.ts';
import type { FlowActor } from '@/modules/qa-case/qa-bug-flow.ts';
import { QaTcLiveDocuments } from '@/modules/qa-case/qa-tc-live.ts';
import type { WorkspaceActor } from '@/modules/workspace/workspace-access.service.ts';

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

/** 팀 권한 확인 결과를 버그 작업의 한 사람 정보로 바꿈 */
export function flowActor(
  actor: WorkspaceActor,
  userId: string,
  projectId: string,
  via: string | null = null,
): FlowActor {
  return { workspaceId: actor.workspaceId, userId, projectId, via };
}
