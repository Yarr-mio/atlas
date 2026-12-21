import { Inject, Injectable } from '@nestjs/common';
import {
  type DevDocHead,
  type DevDocParam,
  devDocBaseFileName,
  devDocDate,
  devDocTitleSlug,
  isFixedDevDocKind,
  isReservedDevDocTitle,
  type RenameDevDocInput,
  SseOp,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { devDocChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import {
  devDocNotFound,
  fixedDevDoc,
  nameReserved,
} from '@/modules/dev-doc/dev-doc-errors.ts';
import {
  retryOnFileNameRace,
  uniqueDevDocFileName,
} from '@/modules/dev-doc/dev-doc-file-name.ts';
import { findDevDocHead } from '@/modules/dev-doc/dev-doc-head.ts';
import { DevDocLinkRenameService } from '@/modules/dev-doc/dev-doc-link-rename.service.ts';
import { DevDocScope } from '@/modules/dev-doc/dev-doc-scope.ts';
import { toIsoDate } from '@/modules/dev-doc/dev-doc-view.ts';

type RenameTx = Pick<TenantClient, 'devDoc' | 'document'>;

interface RenameTarget {
  id: string;
  projectId: string;
  /** 파일명 날짜는 만든 날 그대로 둔다 */
  date: string;
  title: string;
}

/**
 * 개발 문서 이름 바꾸기: 제목 · slug · 파일명(날짜는 그대로)과 본문 document 제목을 함께 바꾼다.
 * 고정 문서 4종은 거부한다(CM-1). 커밋 뒤 이 문서를 링크한 본문(두 버전)의 위키링크를 새 파일명으로 고친다(D-5)
 */
@Injectable()
export class DevDocRenameService {
  private readonly scope: DevDocScope;
  private readonly events: RealtimeBus;
  private readonly links: DevDocLinkRenameService;

  constructor(
    @Inject(DevDocScope) scope: DevDocScope,
    @Inject(RealtimeBus) events: RealtimeBus,
    @Inject(DevDocLinkRenameService) links: DevDocLinkRenameService,
  ) {
    this.scope = scope;
    this.events = events;
    this.links = links;
  }

  async rename(
    userId: string,
    params: DevDocParam,
    input: RenameDevDocInput,
  ): Promise<DevDocHead> {
    const { actor, project, tenant } = await this.scope.resolve(
      userId,
      params,
      'document.edit',
    );
    const row = await tenant.devDoc.findFirst({
      where: { id: params.devDocId, projectId: project.id, deletedAt: null },
      select: {
        id: true,
        kind: true,
        title: true,
        fileName: true,
        date: true,
        createdAt: true,
      },
    });
    if (!row) {
      throw devDocNotFound();
    }
    if (isFixedDevDocKind(row.kind)) {
      throw fixedDevDoc();
    }
    if (isReservedDevDocTitle(input.title)) {
      throw nameReserved();
    }
    if (row.title !== input.title) {
      const target: RenameTarget = {
        id: row.id,
        projectId: project.id,
        date: row.date ? toIsoDate(row.date) : devDocDate(row.createdAt),
        title: input.title,
      };
      const fileName = await retryOnFileNameRace(() =>
        tenant.$transaction((tx) => this.apply(tx, target)),
      );
      this.events.publish(
        actor.workspaceId,
        devDocChanged(project.id, row.id, SseOp.enum.updated),
      );
      await this.links.rewrite({
        workspaceId: actor.workspaceId,
        projectId: project.id,
        userId,
        from: row.fileName,
        to: fileName,
      });
    }
    return findDevDocHead(tenant, project.id, row.id);
  }

  /** 새 파일명 */
  private async apply(tx: RenameTx, target: RenameTarget): Promise<string> {
    const fileName = await uniqueDevDocFileName(
      tx,
      target.projectId,
      devDocBaseFileName(target.date, target.title),
      target.id,
    );
    await tx.devDoc.update({
      where: { id: target.id },
      data: {
        title: target.title,
        slug: devDocTitleSlug(target.title),
        fileName,
      },
    });
    await tx.document.updateMany({
      where: { devDocId: target.id },
      data: { title: target.title },
    });
    return fileName;
  }
}
