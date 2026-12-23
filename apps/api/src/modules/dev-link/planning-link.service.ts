import { Inject, Injectable } from '@nestjs/common';
import {
  devDocTarget,
  isLinkable,
  linkItems,
  type TraceLinkInput,
  unlinkItems,
} from '@polaris/doc-model';
import {
  type DevDocParam,
  DevLinkItemKind,
  LinkKind,
  type LinkTarget,
  type LinkTargetRef,
  type PlanningLinkList,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  type DevDocContext,
  devDocNotFound,
  DevDocScope,
} from '@/modules/dev-doc/dev-doc-scope.ts';
import {
  planningItemNotFound,
  saveRejected,
} from '@/modules/dev-link/dev-link-errors.ts';
import {
  findLivePlanningItem,
  findPlanningItem,
  type PlanningItem,
} from '@/modules/dev-link/planning-item.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';
import {
  TARGET_SELECT,
  toTargets,
} from '@/modules/link-target/link-target.service.ts';

/** 아직 저장되지 않은 삭제는 투영에 없으니, 쓰는 순간 열린 문서에서 다시 본다. 지운 항목은 404 */
function linkLiveItem(doc: Y.Doc, input: TraceLinkInput): void {
  if (!isLinkable(doc, input.source)) {
    throw planningItemNotFound();
  }
  linkItems(doc, input);
}

/** 두 사람이 동시에 달아 겹친 연결은 한 번만(TR-1) */
function uniqueItems(items: readonly LinkTarget[]): LinkTarget[] {
  return [
    ...new Map(
      items.map((item) => [`${item.documentId}:${item.itemKey}`, item]),
    ).values(),
  ];
}

/**
 * 개발 문서 쪽에서 보는 기획 연결. 원본은 기획 문서 Y.Doc의 추적 연결 하나뿐이라(ADR-003),
 * 연결 · 해제는 협업 서버로 그 문서에 써서 열어 둔 사람에게 바로 보인다
 */
@Injectable()
export class PlanningLinkService {
  private readonly scope: DevDocScope;
  private readonly live: LiveDocuments;

  constructor(
    @Inject(DevDocScope) scope: DevDocScope,
    @Inject(LiveDocuments) live: LiveDocuments,
  ) {
    this.scope = scope;
    this.live = live;
  }

  /** 지운 기획 항목은 deleted와 마지막 이름 · 코드로 남기고(TR-5), 지운 문서에서 온 연결은 뺀다 */
  async list(userId: string, params: DevDocParam): Promise<PlanningLinkList> {
    const context = await this.scope.resolve(userId, params);
    await this.assertDevDoc(context, params.devDocId);
    const rows = await context.tenant.link.findMany({
      where: {
        kind: LinkKind.enum.trace,
        target: { devDocId: params.devDocId },
        source: {
          kind: { in: DevLinkItemKind.options },
          document: { projectId: context.project.id, deletedAt: null },
        },
      },
      orderBy: { id: 'asc' },
      select: { source: { select: TARGET_SELECT } },
    });
    return { items: uniqueItems(toTargets(rows.map(({ source }) => source))) };
  }

  /** 이미 이어져 있으면 그대로 */
  async link(
    userId: string,
    params: DevDocParam,
    ref: LinkTargetRef,
  ): Promise<void> {
    const context = await this.scope.resolve(userId, params, 'document.edit');
    await this.assertDevDoc(context, params.devDocId);
    const item = await findLivePlanningItem(context, ref);
    await this.write(context, params.devDocId, item, linkLiveItem);
  }

  /** 지운 기획 항목에 남은 연결도 풀 수 있다 */
  async unlink(
    userId: string,
    params: DevDocParam,
    ref: LinkTargetRef,
  ): Promise<void> {
    const context = await this.scope.resolve(userId, params, 'document.edit');
    await this.assertDevDoc(context, params.devDocId);
    const item = await findPlanningItem(context, ref);
    await this.write(context, params.devDocId, item, unlinkItems);
  }

  private async assertDevDoc(
    { tenant, project }: DevDocContext,
    devDocId: string,
  ): Promise<void> {
    const doc = await tenant.devDoc.findFirst({
      where: { id: devDocId, projectId: project.id, deletedAt: null },
      select: { id: true },
    });
    if (!doc) {
      throw devDocNotFound();
    }
  }

  private async write(
    { actor, project }: DevDocContext,
    devDocId: string,
    { documentId, itemKey, documentType }: PlanningItem,
    command: (doc: Y.Doc, input: TraceLinkInput) => unknown,
  ): Promise<void> {
    const stored = await this.live.replace({
      target: {
        workspaceId: actor.workspaceId,
        projectId: project.id,
        documentId,
        documentType,
      },
      userId: actor.userId,
      keepUndo: true,
      write: (doc) => {
        command(doc, { source: itemKey, ...devDocTarget(devDocId) });
      },
    });
    if (!stored.ok) {
      throw saveRejected();
    }
  }
}
