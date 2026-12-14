import type { TenantClient } from '@/infra/prisma/index.ts';

/**
 * parent_id 트리의 휴지통 규칙(W03-06). 개발 문서 휴지통 대상(W11)이 이 함수들로 구현한다.
 * - 옮기기: 문서와 아직 살아 있는 하위 문서 전부에 같은 deleted_at을 찍는다. 휴지통 항목은 맨 위 문서 하나다
 * - 복원: 같은 deleted_at을 가진 하위만 되살린다(먼저 따로 지운 하위는 휴지통에 남는다).
 *   부모가 지워졌거나 없으면 맨 위(parent_id NULL)로 옮겨 되살린다
 * - 영구 삭제: 따로 지운 것까지 하위 전부를 한 문장으로 지운다(FK NO ACTION은 문장 끝에 검사한다)
 */
type TreeClient = Pick<TenantClient, 'document'>;

export interface DocumentTreeRef {
  projectId: string;
  targetId: string;
}

interface TreeNode {
  id: string;
  deletedAt: Date | null;
}

/** 자신을 뺀 모든 하위 문서 */
async function descendants(
  tx: TreeClient,
  rootId: string,
): Promise<TreeNode[]> {
  const found: TreeNode[] = [];
  let frontier = [rootId];
  while (frontier.length > 0) {
    const children = await tx.document.findMany({
      where: { parentId: { in: frontier } },
      select: { id: true, deletedAt: true },
    });
    found.push(...children);
    frontier = children.map((child) => child.id);
  }
  return found;
}

/** 지운 상태로 바꾸고 제목을 돌려준다. 없거나 이미 지웠으면 null */
export async function trashDocumentTree(
  tx: TreeClient,
  ref: DocumentTreeRef,
  at: Date,
): Promise<string | null> {
  const root = await tx.document.findFirst({
    where: { id: ref.targetId, projectId: ref.projectId, deletedAt: null },
    select: { id: true, title: true },
  });
  if (!root) {
    return null;
  }
  const live = (await descendants(tx, root.id))
    .filter((node) => node.deletedAt === null)
    .map((node) => node.id);
  await tx.document.updateMany({
    where: { id: { in: [root.id, ...live] } },
    data: { deletedAt: at },
  });
  return root.title;
}

export async function restoreDocumentTree(
  tx: TreeClient,
  ref: DocumentTreeRef,
): Promise<void> {
  const root = await tx.document.findFirst({
    where: {
      id: ref.targetId,
      projectId: ref.projectId,
      deletedAt: { not: null },
    },
    select: { id: true, parentId: true, deletedAt: true },
  });
  if (!root?.deletedAt) {
    return;
  }
  const trashedAt = root.deletedAt.getTime();
  const together = (await descendants(tx, root.id))
    .filter((node) => node.deletedAt?.getTime() === trashedAt)
    .map((node) => node.id);
  const parentAlive =
    root.parentId !== null &&
    (await tx.document.count({
      where: { id: root.parentId, deletedAt: null },
    })) > 0;
  await tx.document.updateMany({
    where: { id: { in: together } },
    data: { deletedAt: null },
  });
  await tx.document.updateMany({
    where: { id: root.id },
    data: { deletedAt: null, parentId: parentAlive ? root.parentId : null },
  });
}

/** 하위까지 지우고 지운 문서 id(자신 포함)를 돌려준다. 본문 · anchor는 FK로 함께 지워지고 들어오던 링크는 끊긴다 */
export async function purgeDocumentTree(
  tx: TreeClient,
  ref: DocumentTreeRef,
): Promise<string[]> {
  const root = await tx.document.findFirst({
    where: { id: ref.targetId, projectId: ref.projectId },
    select: { id: true },
  });
  if (!root) {
    return [];
  }
  const ids = [root.id, ...(await descendants(tx, root.id)).map((n) => n.id)];
  await tx.document.deleteMany({ where: { id: { in: ids } } });
  return ids;
}
