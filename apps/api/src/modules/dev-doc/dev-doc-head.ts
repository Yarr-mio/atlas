import type { DevDocHead } from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { devDocNotFound } from '@/modules/dev-doc/dev-doc-errors.ts';
import {
  BRANCH_INCLUDE,
  DOCUMENT_SELECT,
  toDevDocHead,
} from '@/modules/dev-doc/dev-doc-view.ts';

/** 프로젝트 안 문서 하나의 머리(브랜치 폴더 문서 · 공통 문서). 없거나 지웠으면 404 */
export async function findDevDocHead(
  tenant: TenantClient,
  projectId: string,
  devDocId: string,
): Promise<DevDocHead> {
  const row = await tenant.devDoc.findFirst({
    where: { id: devDocId, projectId, deletedAt: null },
    include: {
      branch: { include: BRANCH_INCLUDE },
      documents: DOCUMENT_SELECT,
    },
  });
  if (!row) {
    throw devDocNotFound();
  }
  return toDevDocHead(row);
}
