import {
  QA_BUG_OPEN_EXCLUDED,
  QA_COMPLETION_SEVERITIES,
  qaBugKey,
  QaBugKind,
  type QaOpenBugCondition,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';

type BugTx = Pick<TenantClient, 'qaBugReport'>;

const OPEN = { notIn: [...QA_BUG_OPEN_EXCLUDED] };

/** QA 건 id별 열린 버그 리포트 수, 버그 리포트 목록의 열림과 같은 기준 */
export async function openBugCounts(
  tx: BugTx,
  projectId: string,
): Promise<Map<string, number>> {
  const groups = await tx.qaBugReport.groupBy({
    by: ['qaCaseId'],
    where: { projectId, qaCaseId: { not: null }, status: OPEN },
    _count: { _all: true },
  });
  return new Map(
    groups.flatMap(({ qaCaseId, _count }) =>
      qaCaseId === null ? [] : [[qaCaseId, _count._all]],
    ),
  );
}

/** 열린 Critical, Major 리포트, 보기만 가능해 끝낼 수 없는 장애 종류는 제외 */
export async function openBugCondition(
  tx: BugTx,
  qaCaseId: string,
): Promise<QaOpenBugCondition> {
  const rows = await tx.qaBugReport.findMany({
    where: {
      qaCaseId,
      status: OPEN,
      kind: { not: QaBugKind.enum.incident },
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
