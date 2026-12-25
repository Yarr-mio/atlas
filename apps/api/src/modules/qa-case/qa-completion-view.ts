import { projectQaTc, qaTcBlockerCondition } from '@polaris/doc-model';
import type {
  QaCaseActivity,
  QaCaseActivityType,
  QaCompletion,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { openBugCondition } from '@/modules/qa-case/qa-case-bugs.ts';
import { storedQaTcDoc } from '@/modules/qa-case/qa-tc-state.ts';

export type CompletionTx = Pick<
  TenantClient,
  | 'qaCase'
  | 'qaCaseActivity'
  | 'qaTcWorkbook'
  | 'qaBugReport'
  | 'workspaceMember'
  | 'inboxItem'
>;

interface ActivityRow {
  id: string;
  type: QaCaseActivityType;
  memo: string | null;
  createdAt: Date;
  actor: { id: string; name: string };
}

function toActivity(row: ActivityRow): QaCaseActivity {
  return {
    id: row.id,
    type: row.type,
    actor: { userId: row.actor.id, name: row.actor.name },
    memo: row.memo,
    createdAt: row.createdAt.toISOString(),
  };
}

/** 저장된 TC와 버그 리포트에서 그때그때 계산하는 완료 조건 */
export async function readConditions(
  tx: CompletionTx,
  qaCaseId: string,
): Promise<Pick<QaCompletion, 'blockers' | 'bugs'>> {
  const workbook = await tx.qaTcWorkbook.findFirst({
    where: { qaCaseId },
    select: { state: true, content: true },
  });
  return {
    blockers: qaTcBlockerCondition(
      workbook ? projectQaTc(storedQaTcDoc(workbook)) : { sheets: [] },
    ),
    bugs: await openBugCondition(tx, qaCaseId),
  };
}

export async function readActivities(
  tx: CompletionTx,
  qaCaseId: string,
): Promise<QaCaseActivity[]> {
  const rows = await tx.qaCaseActivity.findMany({
    where: { qaCaseId },
    include: { actor: { select: { id: true, name: true } } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
  return rows.map(toActivity);
}
