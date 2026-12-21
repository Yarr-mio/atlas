import { devDocUniqueFileName } from '@polaris/schema';
import { isUniqueViolation, type TenantClient } from '@/infra/prisma/index.ts';

/** 같은 파일명 · 폴더를 동시에 만들어 유일 제약에 걸리면 다시 계산하는 횟수 */
const UNIQUE_ATTEMPTS = 3;

/**
 * 프로젝트 안에서 비어 있는 파일명(D-2). 같은 이름이 있으면 `-2` · `-3`을 붙인다.
 * 이름을 바꿀 때는 그 문서 자신을 빼고 센다
 */
export async function uniqueDevDocFileName(
  tx: Pick<TenantClient, 'devDoc'>,
  projectId: string,
  base: string,
  exceptId?: string,
): Promise<string> {
  const taken = await tx.devDoc.findMany({
    where: {
      projectId,
      deletedAt: null,
      fileName: { startsWith: base },
      ...(exceptId === undefined ? {} : { id: { not: exceptId } }),
    },
    select: { fileName: true },
  });
  return devDocUniqueFileName(base, new Set(taken.map((row) => row.fileName)));
}

/** 파일명을 고른 뒤 쓰는 트랜잭션을 유일 제약 경합 때 다시 돈다 */
export async function retryOnFileNameRace<T>(
  run: () => Promise<T>,
): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      if (!isUniqueViolation(error) || attempt >= UNIQUE_ATTEMPTS) {
        throw error;
      }
    }
  }
}
