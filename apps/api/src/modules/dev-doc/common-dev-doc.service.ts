import { Inject, Injectable } from '@nestjs/common';
import {
  type CreateCommonDevDocInput,
  type DevDocHead,
  devDocBaseFileName,
  devDocDate,
  devDocTitleSlug,
  isReservedDevDocTitle,
  type ProjectParam,
  SseOp,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { devDocChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import { createDevDocAnchors } from '@/modules/dev-doc/dev-doc-anchor.ts';
import { nameReserved } from '@/modules/dev-doc/dev-doc-errors.ts';
import {
  retryOnFileNameRace,
  uniqueDevDocFileName,
} from '@/modules/dev-doc/dev-doc-file-name.ts';
import { findDevDocHead } from '@/modules/dev-doc/dev-doc-head.ts';
import { DevDocScope } from '@/modules/dev-doc/dev-doc-scope.ts';
import type { WorkspaceActor } from '@/modules/workspace/workspace-access.service.ts';

type CommonTx = Pick<
  TenantClient,
  'devDoc' | 'devDocAssignee' | 'document' | 'anchor'
>;

/**
 * 공통 자유 문서(5절 · D-14 · D16): 카테고리 · 템플릿 없는 Markdown 본문 하나(사람용 · AI용 구분 없음).
 * 경로 `공통/YYYY-MM-DD-<slug>`, 만든 사람이 기본 담당(D-15)
 */
@Injectable()
export class CommonDevDocService {
  private readonly scope: DevDocScope;
  private readonly events: RealtimeBus;

  constructor(
    @Inject(DevDocScope) scope: DevDocScope,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.scope = scope;
    this.events = events;
  }

  async create(
    userId: string,
    params: ProjectParam,
    input: CreateCommonDevDocInput,
  ): Promise<DevDocHead> {
    const { actor, project, tenant } = await this.scope.resolve(
      userId,
      params,
      'document.edit',
    );
    if (isReservedDevDocTitle(input.title)) {
      throw nameReserved();
    }
    const docId = await retryOnFileNameRace(() =>
      tenant.$transaction((tx) =>
        this.insert(tx, actor, project.id, input.title),
      ),
    );
    this.events.publish(
      actor.workspaceId,
      devDocChanged(project.id, docId, SseOp.enum.created),
    );
    return findDevDocHead(tenant, project.id, docId);
  }

  /** 본문은 document 하나(사람용 칸에 둔다. 편집기는 브랜치 문서와 같은 Markdown 편집기) */
  private async insert(
    tx: CommonTx,
    actor: WorkspaceActor,
    projectId: string,
    title: string,
  ): Promise<string> {
    const date = devDocDate(new Date());
    const fileName = await uniqueDevDocFileName(
      tx,
      projectId,
      devDocBaseFileName(date, title),
    );
    const doc = await tx.devDoc.create({
      data: {
        workspaceId: actor.workspaceId,
        projectId,
        kind: 'markdown',
        date: new Date(`${date}T00:00:00.000Z`),
        slug: devDocTitleSlug(title),
        fileName,
        title,
        createdBy: actor.userId,
      },
    });
    await tx.devDocAssignee.create({
      data: {
        workspaceId: actor.workspaceId,
        devDocId: doc.id,
        userId: actor.userId,
      },
    });
    await tx.document.create({
      data: {
        workspaceId: actor.workspaceId,
        projectId,
        type: 'dev_doc',
        title,
        devDocId: doc.id,
        variant: 'human',
        createdBy: actor.userId,
      },
    });
    await createDevDocAnchors(tx, actor.workspaceId, [doc]);
    return doc.id;
  }
}
