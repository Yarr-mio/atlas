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
 * 고정 문서 4종은 거부한다(CM-1). 링크 본문 자동 수정(D-5)은 위키링크(W11-05)가 더한다
 */
@Injectable()
export class DevDocRenameService {
  private readonly scope: DevDocScope;
  private readonly events: RealtimeBus;

  constructor(
    @Inject(DevDocScope) scope: DevDocScope,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.scope = scope;
    this.events = events;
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
      await retryOnFileNameRace(() =>
        tenant.$transaction((tx) => this.apply(tx, target)),
      );
      this.events.publish(
        actor.workspaceId,
        devDocChanged(project.id, row.id, SseOp.enum.updated),
      );
    }
    return findDevDocHead(tenant, project.id, row.id);
  }

  private async apply(tx: RenameTx, target: RenameTarget): Promise<void> {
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
  }
}
