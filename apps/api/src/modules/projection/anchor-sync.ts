import type { AnchorProjection } from '@polaris/doc-model';
import type { StoreTx } from '@/modules/document/document-store-steps.ts';
import { contentHash } from '@/modules/projection/content-hash.ts';
import { hasChanges } from '@/modules/projection/has-changes.ts';

export interface DocumentRef {
  workspaceId: string;
  documentId: string;
}

export interface AnchorRow {
  id: string;
  itemKey: string;
  label: string;
  contentHash: string;
  deleted: boolean;
}

const ANCHOR_SELECT = {
  id: true,
  itemKey: true,
  label: true,
  code: true,
  kind: true,
  contentHash: true,
  deleted: true,
} as const;

/**
 * 문서 항목 → anchor(S-3). 새 항목은 만들고, 바뀐 항목만 고치고, 문서에서 사라진 항목은 deleted로 둔다
 * (행을 지우지 않아 가리키던 링크가 "끊김"으로 남는다). 항목 키 → anchor를 돌려준다
 */
export async function syncAnchors(
  tx: StoreTx,
  { workspaceId, documentId }: DocumentRef,
  anchors: readonly AnchorProjection[],
): Promise<Map<string, AnchorRow>> {
  const existing = await tx.anchor.findMany({
    where: { documentId },
    select: ANCHOR_SELECT,
  });
  const before = new Map(existing.map((row) => [row.itemKey, row]));
  const rows = anchors.map(({ content, ...anchor }) => ({
    ...anchor,
    contentHash: contentHash(content),
  }));

  const created = rows.filter((row) => !before.has(row.itemKey));
  if (created.length > 0) {
    await tx.anchor.createMany({
      data: created.map((row) => ({ workspaceId, documentId, ...row })),
    });
  }
  for (const row of rows) {
    const old = before.get(row.itemKey);
    if (old && hasChanges(old, row)) {
      await tx.anchor.update({ where: { id: old.id }, data: row });
    }
  }
  const present = new Set(rows.map((row) => row.itemKey));
  const gone = existing
    .filter((row) => !present.has(row.itemKey) && !row.deleted)
    .map((row) => row.id);
  if (gone.length > 0) {
    await tx.anchor.updateMany({
      where: { id: { in: gone } },
      data: { deleted: true },
    });
  }

  const after = await tx.anchor.findMany({
    where: { documentId },
    select: ANCHOR_SELECT,
  });
  return new Map(after.map((row) => [row.itemKey, row]));
}
