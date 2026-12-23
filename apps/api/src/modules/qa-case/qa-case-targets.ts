import { HttpStatus } from '@nestjs/common';
import { ErrorCode, LinkTargetKind, type LinkTargetRef } from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import type { TenantClient } from '@/infra/prisma/index.ts';

const TARGET_INVALID =
  '같은 프로젝트의 기획 항목만 테스트 대상으로 둘 수 있습니다.';

type TargetTx = Pick<TenantClient, 'anchor' | 'qaCaseTarget'>;

function targetInvalid(): AppError {
  return new AppError(
    ErrorCode.QaTargetInvalid,
    HttpStatus.BAD_REQUEST,
    TARGET_INVALID,
  );
}

function targetKey(item: LinkTargetRef): string {
  return `${item.documentId}:${item.itemKey}`;
}

/** 같은 프로젝트의 살아 있는 기획 항목인지 보고 anchor id를 입력 순서로 돌려줌 */
export async function resolveTargetIds(
  tx: TargetTx,
  projectId: string,
  targets: readonly LinkTargetRef[],
): Promise<string[]> {
  if (targets.length === 0) {
    return [];
  }
  const rows = await tx.anchor.findMany({
    where: {
      OR: targets.map((item) => ({
        documentId: item.documentId,
        itemKey: item.itemKey,
      })),
      deleted: false,
      kind: { in: [...LinkTargetKind.options] },
      document: { projectId, deletedAt: null },
    },
    select: { id: true, documentId: true, itemKey: true },
  });
  if (rows.length !== targets.length) {
    throw targetInvalid();
  }
  const byKey = new Map(
    rows.flatMap(({ id, documentId, itemKey }) =>
      documentId === null ? [] : [[targetKey({ documentId, itemKey }), id]],
    ),
  );
  return targets.map((item) => {
    const id = byKey.get(targetKey(item));
    if (id === undefined) {
      throw targetInvalid();
    }
    return id;
  });
}

/** QA 건 테스트 대상을 입력 목록으로 바꿈 */
export async function replaceTargets(
  tx: TargetTx,
  workspaceId: string,
  qaCaseId: string,
  anchorIds: readonly string[],
): Promise<void> {
  await tx.qaCaseTarget.deleteMany({ where: { qaCaseId } });
  if (anchorIds.length === 0) {
    return;
  }
  await tx.qaCaseTarget.createMany({
    data: anchorIds.map((anchorId, pos) => ({
      workspaceId,
      qaCaseId,
      anchorId,
      pos,
    })),
  });
}
