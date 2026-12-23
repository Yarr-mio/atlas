import { Inject, Injectable } from '@nestjs/common';
import type { DevAssigneeParam, LinkTargetRef } from '@polaris/schema';
import { isUniqueViolation } from '@/infra/prisma/index.ts';
import { projectionUpdated, RealtimeBus } from '@/infra/realtime/index.ts';
import { assertAssignable } from '@/modules/dev-doc/dev-doc-assignees.ts';
import {
  type DevDocContext,
  DevDocScope,
} from '@/modules/dev-doc/dev-doc-scope.ts';
import { saveRejected } from '@/modules/dev-link/dev-link-errors.ts';
import { findLivePlanningItem } from '@/modules/dev-link/planning-item.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';

/** FR · 화면의 개발 담당 1명(CD-3 · CD-4). 문서 밖 정보라 ⌘Z · 버전 복원과 무관하다 */
@Injectable()
export class DevAssigneeService {
  private readonly scope: DevDocScope;
  private readonly bus: RealtimeBus;
  private readonly live: LiveDocuments;

  constructor(
    @Inject(DevDocScope) scope: DevDocScope,
    @Inject(RealtimeBus) bus: RealtimeBus,
    @Inject(LiveDocuments) live: LiveDocuments,
  ) {
    this.scope = scope;
    this.bus = bus;
    this.live = live;
  }

  /** assigneeId가 null이면 해제 */
  async set(
    userId: string,
    params: DevAssigneeParam,
    assigneeId: string | null,
  ): Promise<void> {
    const context = await this.scope.resolve(userId, params, 'document.edit');
    await this.saveNewItem(context, params);
    const { anchorId } = await findLivePlanningItem(context, params);
    if (assigneeId === null) {
      await context.tenant.anchorAssignee.deleteMany({ where: { anchorId } });
    } else {
      await this.assign(context, anchorId, assigneeId);
    }
    this.bus.publish(
      context.actor.workspaceId,
      projectionUpdated(context.project.id, params.documentId),
    );
  }

  /** 방금 만들거나 되살린 항목은 문서가 저장돼야 투영에 생긴다. 아직 없으면 저장 지연을 기다리지 않고 지금 저장한다 */
  private async saveNewItem(
    { actor: { workspaceId }, tenant, project }: DevDocContext,
    { documentId, itemKey }: LinkTargetRef,
  ): Promise<void> {
    const document = await tenant.document.findFirst({
      where: {
        id: documentId,
        projectId: project.id,
        deletedAt: null,
        anchors: { none: { itemKey, deleted: false } },
      },
      select: { type: true },
    });
    if (!document) {
      return;
    }
    const { ok } = await this.live.savePending({
      workspaceId,
      projectId: project.id,
      documentId,
      documentType: document.type,
    });
    if (!ok) {
      throw saveRejected();
    }
  }

  /** 처음 지정하는 요청이 겹치면 upsert(읽고 넣기)가 유일 제약에 걸린다. 그때는 먼저 들어간 행을 고친다 */
  private async assign(
    { actor: { workspaceId }, tenant }: DevDocContext,
    anchorId: string,
    userId: string,
  ): Promise<void> {
    await assertAssignable(tenant, userId);
    try {
      await tenant.anchorAssignee.upsert({
        where: { anchorId },
        create: { workspaceId, anchorId, userId },
        update: { userId },
      });
    } catch (error) {
      if (!isUniqueViolation(error)) {
        throw error;
      }
      await tenant.anchorAssignee.updateMany({
        where: { anchorId },
        data: { userId },
      });
    }
  }
}
