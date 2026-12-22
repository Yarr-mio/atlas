import { type AppError, notFoundError } from '@/common/errors/app-error.ts';
import type { Prisma, TenantClient } from '@/infra/prisma/index.ts';

const VERSION_NOT_FOUND = '버전을 찾을 수 없습니다.';

/** 없는 버전 · 다른 문서의 버전은 같은 404 */
export function versionNotFound(): AppError {
  return notFoundError(VERSION_NOT_FOUND);
}

/** 그 문서의 버전 하나를 고른 칸만 읽는다. 없으면 404 */
export async function findDocumentVersion<
  S extends Prisma.DocumentVersionSelect,
>(
  tenant: TenantClient,
  documentId: string,
  versionId: string,
  select: S,
): Promise<Prisma.DocumentVersionGetPayload<{ select: S }>> {
  // 확장 클라이언트 조회 호출의 타입 비교 깊이 제한 회피
  const version = await (
    tenant.documentVersion.findFirst as (args: {
      where: { id: string; documentId: string };
      select: S;
    }) => Promise<Prisma.DocumentVersionGetPayload<{ select: S }> | null>
  )({
    where: { id: versionId, documentId },
    select,
  });
  if (!version) {
    throw versionNotFound();
  }
  return version;
}
