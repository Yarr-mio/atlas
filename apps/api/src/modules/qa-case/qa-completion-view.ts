import { projectQaTc, qaTcBlockerCondition } from '@polaris/doc-model';
import {
  type QaCaseActivity,
  QaCaseActivityType,
  type QaCompletion,
  type QaTcContent,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { openBugCondition } from '@/modules/qa-case/qa-case-bugs.ts';
import { readRounds } from '@/modules/qa-case/qa-completion-rounds.ts';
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

/** 저장된 TC 내용, 통합 문서가 없으면 빈 내용 */
async function readTcContent(
  tx: CompletionTx,
  qaCaseId: string,
): Promise<QaTcContent> {
  const workbook = await tx.qaTcWorkbook.findFirst({
    where: { qaCaseId },
    select: { state: true, content: true },
  });
  return workbook ? projectQaTc(storedQaTcDoc(workbook)) : { sheets: [] };
}

/** 저장된 TC와 버그 리포트에서 그때그때 계산하는 완료 조건 */
export async function readConditions(
  tx: CompletionTx,
  qaCaseId: string,
): Promise<Pick<QaCompletion, 'blockers' | 'bugs'>> {
  return {
    blockers: qaTcBlockerCondition(await readTcContent(tx, qaCaseId)),
    bugs: await openBugCondition(tx, qaCaseId),
  };
}

/** 진행, 확인 탭의 완료 조건, 회차별 결과, 기록, TC는 한 번만 읽음 */
export async function readCompletion(
  tx: CompletionTx,
  qaCaseId: string,
): Promise<QaCompletion> {
  const content = await readTcContent(tx, qaCaseId);
  return {
    blockers: qaTcBlockerCondition(content),
    bugs: await openBugCondition(tx, qaCaseId),
    rounds: await readRounds(tx, qaCaseId, content),
    activities: await readActivities(tx, qaCaseId),
  };
}

/** 마지막으로 완료를 요청한 사람 */
export async function lastRequesterId(
  tx: CompletionTx,
  qaCaseId: string,
): Promise<string | undefined> {
  const row = await tx.qaCaseActivity.findFirst({
    where: { qaCaseId, type: QaCaseActivityType.enum.completion_requested },
    select: { actorId: true },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });
  return row?.actorId;
}

async function readActivities(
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
