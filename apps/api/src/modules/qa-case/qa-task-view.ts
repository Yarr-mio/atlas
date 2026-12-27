import {
  projectQaTc,
  qaTcRowBlank,
  qaTcRowInProgress,
  qaTcRowOutcome,
  qaTcRowTitle,
} from '@polaris/doc-model';
import {
  qaBugKey,
  type QaBugKind,
  QaBugStatus,
  type QaBugTask,
  qaBugTcNumber,
  type QaCaseTask,
  qaCaseKey,
  type QaCaseStatus,
  QaTaskKind,
  QaTcResult,
  type QaTestTask,
} from '@polaris/schema';
import { dateOnly } from '@/modules/qa-case/qa-case-view.ts';
import {
  type StoredQaTc,
  storedQaTcDoc,
} from '@/modules/qa-case/qa-tc-state.ts';

interface Person {
  id: string;
  name: string;
}
const PERSON = { select: { id: true, name: true } } as const;

/** 할 일로 볼 QA 건 조회 칸 */
export const TASK_CASE_SELECT = {
  id: true,
  seq: true,
  name: true,
  status: true,
  dueOn: true,
  updatedAt: true,
  creator: PERSON,
  tcWorkbook: { select: { state: true, content: true, updatedAt: true } },
} as const;

/** 할 일로 볼 리포트 조회 칸, 해결 기록은 마지막 회차만 */
export const TASK_BUG_SELECT = {
  id: true,
  seq: true,
  kind: true,
  title: true,
  status: true,
  reopened: true,
  urgent: true,
  qaCaseSeq: true,
  createdBy: true,
  assigneeId: true,
  updatedAt: true,
  creator: PERSON,
  assigner: PERSON,
  fixes: {
    orderBy: { round: 'desc' as const },
    take: 1,
    select: { round: true, deploy: true, verifierId: true, creator: PERSON },
  },
} as const;

export interface TaskCaseRow {
  id: string;
  seq: number;
  name: string;
  status: QaCaseStatus;
  dueOn: Date | null;
  updatedAt: Date;
  creator: Person;
  tcWorkbook: (StoredQaTc & { updatedAt: Date }) | null;
}

export interface TaskBugRow {
  id: string;
  seq: number;
  kind: QaBugKind;
  title: string;
  status: QaBugStatus;
  reopened: boolean;
  urgent: boolean;
  qaCaseSeq: number | null;
  createdBy: string;
  assigneeId: string | null;
  updatedAt: Date;
  creator: Person;
  assigner: Person | null;
  fixes: {
    round: number;
    deploy: string | null;
    verifierId: string | null;
    creator: Person;
  }[];
}

function personView(person: Person) {
  return { userId: person.id, name: person.name };
}

/** QA 건 하나의 담당 할 일과 결과가 없는 TC, 빈 행은 세지 않음 */
export function caseTasks(row: TaskCaseRow): {
  task: QaCaseTask;
  tests: QaTestTask[];
} {
  const key = qaCaseKey(row.seq);
  const requestedBy = personView(row.creator);
  const tests: QaTestTask[] = [];
  let total = 0;
  if (row.tcWorkbook) {
    const updatedAt = row.tcWorkbook.updatedAt.toISOString();
    for (const sheet of projectQaTc(storedQaTcDoc(row.tcWorkbook)).sheets) {
      sheet.rows.forEach((tc, index) => {
        if (qaTcRowBlank(tc, sheet.columns)) {
          return;
        }
        total += 1;
        if (qaTcRowOutcome(tc, sheet.columns) !== null) {
          return;
        }
        tests.push({
          kind: QaTaskKind.enum.test,
          id: tc.id,
          key: tc.name.trim() || qaBugTcNumber(index),
          title: qaTcRowTitle(tc, sheet.columns),
          qaCaseKey: key,
          sheetId: sheet.id,
          result: qaTcRowInProgress(tc, sheet.columns)
            ? QaTcResult.enum.in_progress
            : null,
          requestedBy,
          updatedAt,
        });
      });
    }
  }
  return {
    task: {
      kind: QaTaskKind.enum.case,
      id: row.id,
      key,
      title: row.name,
      qaCaseKey: key,
      status: row.status,
      dueOn: row.dueOn === null ? null : dateOnly(row.dueOn),
      tcDone: total - tests.length,
      tcTotal: total,
      requestedBy,
      updatedAt: row.updatedAt.toISOString(),
    },
    tests,
  };
}

/** 2차 테스트 요청 대상, 비어 있으면 보고한 사람 */
export function verifierIdOf(row: TaskBugRow): string {
  return row.fixes[0]?.verifierId ?? row.createdBy;
}

function bugTaskKind(row: TaskBugRow): QaBugTask['kind'] {
  if (row.status === QaBugStatus.enum.awaiting_reverify) {
    return QaTaskKind.enum.reverify;
  }
  return row.assigneeId === null ? QaTaskKind.enum.assign : QaTaskKind.enum.fix;
}

/** 재검증은 수정한 사람, 수정은 지정한 사람, 할당 필요는 올린 사람이 요청한 것으로 표시 */
export function bugTask(row: TaskBugRow): QaBugTask {
  const fix = row.fixes[0];
  const kind = bugTaskKind(row);
  const reverify = kind === QaTaskKind.enum.reverify;
  const requester = (reverify ? fix?.creator : row.assigner) ?? row.creator;
  return {
    kind,
    id: row.id,
    key: qaBugKey(row.seq),
    title: row.title,
    qaCaseKey: row.qaCaseSeq === null ? null : qaCaseKey(row.qaCaseSeq),
    bugKind: row.kind,
    status: row.status,
    reopened: row.reopened,
    urgent: row.urgent,
    fixRound: fix?.round ?? 0,
    deploy: fix?.deploy ?? null,
    requestedBy: personView(requester),
    updatedAt: row.updatedAt.toISOString(),
  };
}
