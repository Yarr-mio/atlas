import { Inject, Injectable } from '@nestjs/common';
import {
  type DevDocParam,
  devDocBaseFileName,
  devDocDate,
  devDocTitleSlug,
  isFixedDevDocKind,
  isReservedDevDocTitle,
  type RenameDevDocInput,
  type RenameDevDocResult,
  SseOp,
} from '@polaris/schema';
import { lockDevDoc, type TenantClient } from '@/infra/prisma/index.ts';
import { devDocChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import { renameDevDocAnchor } from '@/modules/dev-doc/dev-doc-anchor.ts';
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
import {
  DevDocPendingLinks,
  type PendingLinkScope,
} from '@/modules/dev-doc/dev-doc-pending-links.ts';
import { DevDocScope } from '@/modules/dev-doc/dev-doc-scope.ts';
import { toIsoDate } from '@/modules/dev-doc/dev-doc-view.ts';

type RenameTx = Pick<
  TenantClient,
  'devDoc' | 'document' | 'anchor' | 'link' | '$queryRaw'
>;

interface RenameTarget {
  workspaceId: string;
  id: string;
  projectId: string;
  /** 파일명 날짜는 만든 날 그대로 둔다 */
  date: string;
  title: string;
}

/** 고칠 옛 이름: 남아 있던 것 + 방금까지의 파일명. 새 파일명과 같은 것은 고칠 필요가 없다 */
function pendingNames(
  current: { fileName: string; pendingLinkNames: string[] },
  fileName: string,
): string[] {
  return [...new Set([...current.pendingLinkNames, current.fileName])].filter(
    (name) => name !== fileName,
  );
}

/**
 * 개발 문서 이름 바꾸기: 제목 · slug · 파일명(날짜는 그대로)과 본문 document 제목을 함께 바꾼다.
 * 고정 문서 4종은 거부한다(CM-1). 커밋 뒤 이 문서를 링크한 본문(두 버전)의 위키링크를 새 파일명으로 고친다(D-5).
 * 링크 수정이 실패해도 이름은 바뀐 채 `linksRewritten: false`로 답하고, 같은 이름으로 다시 요청하면 남은 링크를 고친다
 */
@Injectable()
export class DevDocRenameService {
  private readonly scope: DevDocScope;
  private readonly events: RealtimeBus;
  private readonly pending: DevDocPendingLinks;

  constructor(
    @Inject(DevDocScope) scope: DevDocScope,
    @Inject(RealtimeBus) events: RealtimeBus,
    @Inject(DevDocPendingLinks) pending: DevDocPendingLinks,
  ) {
    this.scope = scope;
    this.events = events;
    this.pending = pending;
  }

  async rename(
    userId: string,
    params: DevDocParam,
    input: RenameDevDocInput,
  ): Promise<RenameDevDocResult> {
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
        pendingLinkNames: true,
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
    const renames = row.title !== input.title;
    if (renames) {
      const target: RenameTarget = {
        workspaceId: actor.workspaceId,
        id: row.id,
        projectId: project.id,
        date: row.date ? toIsoDate(row.date) : devDocDate(row.createdAt),
        title: input.title,
      };
      await retryOnFileNameRace(() =>
        tenant.$transaction((tx) => this.apply(tx, target)),
      );
    }
    const linksRewritten = await this.fixLinks({
      workspaceId: actor.workspaceId,
      projectId: project.id,
      userId,
      devDocId: row.id,
      notify: renames || row.pendingLinkNames.length > 0,
    });
    const head = await findDevDocHead(tenant, project.id, row.id);
    return { ...head, linksRewritten };
  }

  /** 남은 링크를 고친 뒤 알린다. 먼저 알리면 고치는 중인 문서가 "못 고친 링크가 있음"으로 읽힌 채 남는다 */
  private async fixLinks({
    notify,
    ...scope
  }: PendingLinkScope & { notify: boolean }): Promise<boolean> {
    try {
      return await this.pending.flush(scope);
    } finally {
      if (notify) {
        this.events.publish(
          scope.workspaceId,
          devDocChanged(scope.projectId, scope.devDocId, SseOp.enum.updated),
        );
      }
    }
  }

  /** 새 파일명으로 바꾸고 옛 파일명을 고칠 링크 이름으로 남긴다(링크를 다 고치면 DevDocPendingLinks가 비운다) */
  private async apply(tx: RenameTx, target: RenameTarget): Promise<void> {
    await lockDevDoc(tx, target.workspaceId, target.id);
    const current = await tx.devDoc.findUniqueOrThrow({
      where: { id: target.id },
      select: { fileName: true, pendingLinkNames: true },
    });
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
        pendingLinkNames: pendingNames(current, fileName),
      },
    });
    await tx.document.updateMany({
      where: { devDocId: target.id },
      data: { title: target.title },
    });
    await renameDevDocAnchor(tx, target.id, target.title);
  }
}
