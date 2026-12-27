import {
  QA_BUG_OPEN_EXCLUDED,
  QA_COMPLETION_SEVERITIES,
  qaBugKey,
  QaBugKind,
  type QaOpenBugCondition,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';

type BugTx = Pick<TenantClient, 'qaBugReport'>;

/** 열린 리포트 조건, 보기만 가능해 끝낼 수 없는 장애 종류 제외 */
export const OPEN_BUG = {
  status: { notIn: [...QA_BUG_OPEN_EXCLUDED] },
  kind: { not: QaBugKind.enum.incident },
};

/** QA 건 id별 열린 버그 리포트 수, 버그 리포트 목록의 열림과 같은 기준 */
export async function openBugCounts(
  tx: BugTx,
  projectId: string,
): Promise<Map<string, number>> {
  const groups = await tx.qaBugReport.groupBy({
    by: ['qaCaseId'],
    where: { projectId, qaCaseId: { not: null }, ...OPEN_BUG },
    _count: { _all: true },
  });
  return new Map(
    groups.flatMap(({ qaCaseId, _count }) =>
      qaCaseId === null ? [] : [[qaCaseId, _count._all]],
    ),
  );
}

/** 열린 Critical, Major 리포트 */
export async function openBugCondition(
  tx: BugTx,
  qaCaseId: string,
): Promise<QaOpenBugCondition> {
  const rows = await tx.qaBugReport.findMany({
    where: {
      qaCaseId,
      ...OPEN_BUG,
      severity: { in: [...QA_COMPLETION_SEVERITIES] },
    },
    select: { seq: true, severity: true },
    orderBy: { seq: 'asc' },
  });
  return {
    met: rows.length === 0,
    open: rows.flatMap(({ seq, severity }) =>
      severity === null ? [] : [{ key: qaBugKey(seq), severity }],
    ),
  };
}
