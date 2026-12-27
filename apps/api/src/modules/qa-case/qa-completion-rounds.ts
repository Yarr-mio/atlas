import { qaTcRounds } from '@polaris/doc-model';
import {
  qaBugKey,
  QaBugLinkKind,
  QaBugStatus,
  QaRound,
  type QaRoundBug,
  type QaRoundResult,
  type QaTcContent,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';

type BugTx = Pick<TenantClient, 'qaBugReport'>;

/** 연결 TC가 2차에서 실패한 리포트는 2차, 나머지는 1차 */
async function roundBugs(
  tx: BugTx,
  qaCaseId: string,
  secondFailedRowIds: readonly string[],
): Promise<Record<QaRound, QaRoundBug[]>> {
  const failed = new Set(secondFailedRowIds);
  const rows = await tx.qaBugReport.findMany({
    where: { qaCaseId, status: { not: QaBugStatus.enum.drafting } },
    select: {
      seq: true,
      severity: true,
      links: {
        where: { kind: QaBugLinkKind.enum.tc },
        select: { rowId: true },
      },
    },
    orderBy: { seq: 'asc' },
  });
  const bugs: Record<QaRound, QaRoundBug[]> = { first: [], second: [] };
  for (const { seq, severity, links } of rows) {
    const inSecond = links.some(({ rowId }) => rowId && failed.has(rowId));
    const round = inSecond ? QaRound.enum.second : QaRound.enum.first;
    bugs[round].push({ key: qaBugKey(seq), severity });
  }
  return bugs;
}

/** 저장된 TC와 버그 리포트에서 그때그때 계산하는 회차별 결과 */
export async function readRounds(
  tx: BugTx,
  qaCaseId: string,
  content: QaTcContent,
): Promise<QaRoundResult[]> {
  const { first, second, secondFailedRowIds } = qaTcRounds(content);
  const bugs = await roundBugs(tx, qaCaseId, secondFailedRowIds);
  const result: QaRoundResult[] = [
    { round: QaRound.enum.first, counts: first, bugs: bugs.first },
  ];
  if (second) {
    result.push({
      round: QaRound.enum.second,
      counts: second,
      bugs: bugs.second,
    });
  }
  return result;
}
