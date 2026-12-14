import type { StoreTarget } from '@/modules/document/collab-context.ts';
import type { StoreTx } from '@/modules/document/document-store-steps.ts';

/**
 * 본문 이미지 → document_asset(ERD E-9). 같은 프로젝트의 완료 확인을 통과한 자산만 잇고,
 * 본문에서 빠진 자산의 행은 지운다(행이 없으면 참조 0)
 */
export async function syncDocumentAssets(
  tx: StoreTx,
  { workspaceId, projectId, documentId }: StoreTarget,
  assetIds: readonly string[],
): Promise<void> {
  const accepted =
    assetIds.length === 0
      ? []
      : await tx.asset.findMany({
          where: {
            id: { in: [...assetIds] },
            projectId,
            verifiedAt: { not: null },
          },
          select: { id: true },
        });
  const wanted = accepted.map((asset) => asset.id);
  await tx.documentAsset.deleteMany({
    where: { documentId, assetId: { notIn: wanted } },
  });
  if (wanted.length > 0) {
    await tx.documentAsset.createMany({
      data: wanted.map((assetId) => ({ workspaceId, documentId, assetId })),
      skipDuplicates: true,
    });
  }
}
