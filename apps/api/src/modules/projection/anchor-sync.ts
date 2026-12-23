import type { AnchorProjection } from '@polaris/doc-model';
import type { StoredAnchorKind } from '@polaris/schema';
import type { StoreTx } from '@/modules/document/document-store-steps.ts';
import { contentHash } from '@/modules/projection/content-hash.ts';
import { diffRows, rowsByKey } from '@/modules/projection/row-diff.ts';

export interface DocumentRef {
  workspaceId: string;
  projectId: string;
  documentId: string;
}

export interface AnchorRow {
  id: string;
  itemKey: string;
  kind: StoredAnchorKind;
  label: string;
  /** 개발 문서 anchor는 null */
  contentHash: string | null;
  reviewMark: string | null;
  deleted: boolean;
}

const ANCHOR_SELECT = {
  id: true,
  itemKey: true,
  label: true,
  code: true,
  kind: true,
  contentHash: true,
  reviewMark: true,
  deleted: true,
} as const;

/**
 * 문서 항목 → anchor(S-3). 새 항목은 만들고, 바뀐 항목만 고치고, 문서에서 사라진 항목은 deleted로 둔다
 * (행을 지우지 않아 가리키던 링크가 "끊김"으로 남는다). 항목 키 → anchor를 돌려준다
 */
export async function syncAnchors(
  tx: StoreTx,
  { workspaceId, documentId }: DocumentRef,
  anchors: readonly AnchorProjection<StoredAnchorKind>[],
): Promise<Map<string, AnchorRow>> {
  const existing = await tx.anchor.findMany({
    where: { documentId },
    select: ANCHOR_SELECT,
  });
  const rows = anchors.map(({ content, ...anchor }) => ({
    ...anchor,
    contentHash: contentHash(content),
  }));
  const { created, changed, gone } = diffRows(
    rowsByKey(existing, (row) => row.itemKey),
    rows,
    (row) => row.itemKey,
  );

  if (created.length > 0) {
    await tx.anchor.createMany({
      data: created.map((row) => ({ workspaceId, documentId, ...row })),
    });
  }
  for (const { id, row } of changed) {
    await tx.anchor.update({ where: { id }, data: row });
  }
  const softDeleted = gone.filter((row) => !row.deleted).map((row) => row.id);
  if (softDeleted.length > 0) {
    await tx.anchor.updateMany({
      where: { id: { in: softDeleted } },
      data: { deleted: true },
    });
  }

  const after = await tx.anchor.findMany({
    where: { documentId },
    select: ANCHOR_SELECT,
  });
  return rowsByKey(after, (row) => row.itemKey);
}
