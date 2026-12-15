import type { Asset, TenantClient } from '@/infra/prisma/index.ts';
import { s3KeyOf } from '@/modules/asset/asset-files.ts';

// 리뷰(2026-12-17): 업로드(asset.service)와 프로젝트 사이 복사(asset-copy.service)가 같은 본문으로 두던 행 만들기 · 확인 표시를 모았다
export interface NewAssetRow {
  workspaceId: string;
  projectId: string;
  mime: string;
  size: number;
  sha256: string;
}

/** 행을 만들고, 만든 id로 정하는 저장소 키(S-10)를 같은 트랜잭션에서 채운다 */
export function createAssetRow(
  tenant: TenantClient,
  row: NewAssetRow,
): Promise<Asset> {
  return tenant.$transaction(async (tx) => {
    const created = await tx.asset.create({ data: { ...row, s3Key: '' } });
    return tx.asset.update({
      where: { id: created.id },
      data: { s3Key: s3KeyOf(created) },
    });
  });
}

/** 저장소 객체의 크기 · 해시 확인을 통과했다(W03 결정 8) */
export async function markAssetVerified(
  tenant: TenantClient,
  assetId: string,
): Promise<void> {
  await tenant.asset.update({
    where: { id: assetId },
    data: { verifiedAt: new Date() },
  });
}
