import {
  Inject,
  Injectable,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import type { Hocuspocus } from '@hocuspocus/server';
import { CollabServer } from '@/collab/collab.server.ts';
import {
  type Revocation,
  RevocationBus,
  revokes,
} from '@/infra/realtime/index.ts';
import type { CollabContext } from '@/modules/document/collab-context.ts';

/** Hocuspocus의 Forbidden 닫기 코드. 웹 provider는 이 문서 연결을 인증 전 상태로 돌린다 */
const REVOKED_CLOSE = { code: 4403, reason: 'Forbidden' };

/** 권한이 사라진 사람의 문서 연결을 닫는다. 같은 소켓의 다른 문서 연결은 그대로 둔다 */
export function closeRevoked(
  hocuspocus: Hocuspocus,
  revocation: Revocation,
): void {
  for (const document of hocuspocus.documents.values()) {
    for (const connection of document.getConnections()) {
      if (revokes(revocation, connection.context as CollabContext)) {
        connection.close(REVOKED_CLOSE);
      }
    }
  }
}

/** 멤버 제거 · 역할 변경 · 세션 끊기 알림을 받아 열린 협업 연결을 닫는다 */
@Injectable()
export class CollabRevocations
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly collab: CollabServer;
  private readonly revocations: RevocationBus;
  private unsubscribe = (): void => {};

  constructor(
    @Inject(CollabServer) collab: CollabServer,
    @Inject(RevocationBus) revocations: RevocationBus,
  ) {
    this.collab = collab;
    this.revocations = revocations;
  }

  onApplicationBootstrap(): void {
    this.unsubscribe = this.revocations.subscribe((revocation) =>
      closeRevoked(this.collab.hocuspocus, revocation),
    );
  }

  onModuleDestroy(): void {
    this.unsubscribe();
  }
}
