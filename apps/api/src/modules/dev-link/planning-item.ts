import {
  DevLinkItemKind,
  type LinkTargetRef,
  type StoredDocumentType,
} from '@polaris/schema';
import type { DevDocContext } from '@/modules/dev-doc/dev-doc-scope.ts';
import {
  itemUnsupported,
  planningItemNotFound,
} from '@/modules/dev-link/dev-link-errors.ts';

export interface PlanningItem extends LinkTargetRef {
  anchorId: string;
  documentType: StoredDocumentType;
  deleted: boolean;
}

/**
 * 이 프로젝트 기획 문서의 FR · 화면 하나. 다른 팀 · 다른 프로젝트 · 지운 문서의 항목은 404,
 * 개발 담당 · 연결을 달 수 없는 유형이면 400(CD-4)
 */
export async function findPlanningItem(
  { tenant, project }: Pick<DevDocContext, 'tenant' | 'project'>,
  { documentId, itemKey }: LinkTargetRef,
): Promise<PlanningItem> {
  const anchor = await tenant.anchor.findFirst({
    where: {
      documentId,
      itemKey,
      document: { projectId: project.id, deletedAt: null },
    },
    select: {
      id: true,
      kind: true,
      deleted: true,
      document: { select: { type: true } },
    },
  });
  if (!anchor?.document) {
    throw planningItemNotFound();
  }
  if (!DevLinkItemKind.safeParse(anchor.kind).success) {
    throw itemUnsupported();
  }
  return {
    documentId,
    itemKey,
    anchorId: anchor.id,
    documentType: anchor.document.type,
    deleted: anchor.deleted,
  };
}

/** 살아 있는 항목만. 지운 항목은 404 */
export async function findLivePlanningItem(
  context: Pick<DevDocContext, 'tenant' | 'project'>,
  ref: LinkTargetRef,
): Promise<PlanningItem> {
  const item = await findPlanningItem(context, ref);
  if (item.deleted) {
    throw planningItemNotFound();
  }
  return item;
}
