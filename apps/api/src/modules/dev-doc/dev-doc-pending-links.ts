import { Inject, Injectable, Logger } from '@nestjs/common';
import { Database, lockDevDoc } from '@/infra/prisma/index.ts';
import { DevDocLinkRenameService } from '@/modules/dev-doc/dev-doc-link-rename.service.ts';

export interface PendingLinkScope {
  workspaceId: string;
  projectId: string;
  userId: string;
  devDocId: string;
}

/**
 * 이름 변경 뒤 남은 링크 고치기(D-5 복구, W11 결정 3). 이름을 바꾼 트랜잭션이 옛 파일명을 `pending_link_names`에 남기고,
 * 여기서 그 이름을 가리키는 링크를 모두 지금 파일명으로 고친 뒤 고친 이름만 지운다. 실패한 이름은 남아 다음 요청이 다시 고친다
 */
@Injectable()
export class DevDocPendingLinks {
  private readonly logger = new Logger(DevDocPendingLinks.name);
  private readonly db: Database;
  private readonly links: DevDocLinkRenameService;

  constructor(
    @Inject(Database) db: Database,
    @Inject(DevDocLinkRenameService) links: DevDocLinkRenameService,
  ) {
    this.db = db;
    this.links = links;
  }

  /** 남은 옛 이름이 없게 되면 true */
  async flush(scope: PendingLinkScope): Promise<boolean> {
    const tenant = this.db.tenant(scope.workspaceId);
    const row = await tenant.devDoc.findFirst({
      where: { id: scope.devDocId, projectId: scope.projectId },
      select: { fileName: true, pendingLinkNames: true },
    });
    if (!row || row.pendingLinkNames.length === 0) {
      return true;
    }
    const done: string[] = [];
    for (const from of row.pendingLinkNames) {
      if (await this.rewrite(scope, from, row.fileName)) {
        done.push(from);
      }
    }
    if (done.length > 0) {
      await tenant.$transaction(async (tx) => {
        await lockDevDoc(tx, scope.workspaceId, scope.devDocId);
        const current = await tx.devDoc.findUniqueOrThrow({
          where: { id: scope.devDocId },
          select: { pendingLinkNames: true },
        });
        await tx.devDoc.update({
          where: { id: scope.devDocId },
          data: {
            pendingLinkNames: current.pendingLinkNames.filter(
              (name) => !done.includes(name),
            ),
          },
        });
      });
    }
    return done.length === row.pendingLinkNames.length;
  }

  private async rewrite(
    scope: PendingLinkScope,
    from: string,
    to: string,
  ): Promise<boolean> {
    try {
      await this.links.rewrite({ ...scope, from, to });
      return true;
    } catch {
      this.logger.warn(
        { devDocId: scope.devDocId },
        '이름 변경 뒤 링크 수정 실패, 다음 요청에서 다시 시도',
      );
      return false;
    }
  }
}
