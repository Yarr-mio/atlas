import {
  Inject,
  Injectable,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { qaTcCollabName } from '@polaris/schema';
import { CollabServer } from '@/collab/collab.server.ts';
import {
  QaTcLiveDocuments,
  type QaTcLiveWrite,
} from '@/modules/qa-case/qa-tc-live.ts';
import { QaTcStoreService } from '@/modules/qa-case/qa-tc-store.service.ts';

/** 직접 연결로 같은 TC Y.Doc에 서버 변경을 적용하고 저장 */
@Injectable()
export class QaTcLiveConnection
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private detach = (): void => {};

  private readonly collab: CollabServer;
  private readonly live: QaTcLiveDocuments;
  private readonly store: QaTcStoreService;

  constructor(
    @Inject(CollabServer) collab: CollabServer,
    @Inject(QaTcLiveDocuments) live: QaTcLiveDocuments,
    @Inject(QaTcStoreService) store: QaTcStoreService,
  ) {
    this.collab = collab;
    this.live = live;
    this.store = store;
  }

  onApplicationBootstrap(): void {
    this.detach = this.live.attach((request) => this.writeLive(request));
  }

  private async writeLive(request: QaTcLiveWrite): Promise<boolean> {
    const { target, context } = request;
    const hocuspocus = this.collab.hocuspocus;
    const connection = await hocuspocus.openDirectConnection(
      qaTcCollabName(target.qaCaseId),
      context as never,
    );
    try {
      const document = connection.document;
      if (!document) {
        throw new Error('TC 문서 연결이 닫혔습니다.');
      }
      const applied = await request.write(document);
      if (!applied) {
        return false;
      }
      const result = await this.store.store(target, document);
      if (!result.ok) {
        throw new Error(result.paths.join(', '));
      }
      return true;
    } finally {
      await connection.disconnect();
    }
  }

  onModuleDestroy(): void {
    this.detach();
  }
}
