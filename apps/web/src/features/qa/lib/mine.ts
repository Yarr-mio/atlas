import {
  qaBugRoundLabel,
  type QaTask,
  QaTaskKind,
  type QaTestTask,
} from '@polaris/schema';
import {
  QA_BUG_STATUS_LABEL,
  QA_BUG_STATUS_TONE,
} from '@/features/qa/lib/bug-labels';
import { bugRecentLabel } from '@/features/qa/lib/bug-time';
import {
  dueOnLabel,
  QA_EMPTY_LABEL,
  QA_STATUS_LABEL,
  QA_STATUS_TONE,
} from '@/features/qa/lib/labels';
import { QA_TC_RESULT_LABEL } from '@/features/qa/lib/qa-tc-view';
import type { BadgeTone } from '@/ui';

export const QA_MINE_FILTER_ALL = 'all';
export type QaMineFilter = typeof QA_MINE_FILTER_ALL | QaTaskKind;

/** 할 일 분류, 재검증, 수정, 할당 필요는 모두 리포트 */
export const QA_TASK_GROUP = {
  case: 'case',
  tc: 'tc',
  report: 'report',
} as const;
export type QaTaskGroup = (typeof QA_TASK_GROUP)[keyof typeof QA_TASK_GROUP];
export type QaMineGroup = typeof QA_MINE_FILTER_ALL | QaTaskGroup;

export const QA_TASK_GROUP_LABEL: Record<QaTaskGroup, string> = {
  case: 'QA 건',
  tc: 'TC',
  report: '리포트',
};

const GROUP_OF: Record<QaTaskKind, QaTaskGroup> = {
  case: QA_TASK_GROUP.case,
  test: QA_TASK_GROUP.tc,
  reverify: QA_TASK_GROUP.report,
  fix: QA_TASK_GROUP.report,
  assign: QA_TASK_GROUP.report,
};

export const QA_TASK_LABEL: Record<QaTaskKind, string> = {
  case: '담당',
  test: '테스트',
  reverify: '재검증',
  fix: '수정',
  assign: '할당 필요',
};

export const QA_TASK_TONE: Record<QaTaskKind, BadgeTone> = {
  case: 'info',
  test: 'review',
  reverify: 'success',
  fix: 'warning',
  assign: 'danger',
};

const NOT_RUN = '미실행';
const META_SEP = ' · ';

/** 분류 안에서 고를 수 있는 할 일 종류 */
export function qaTaskKindsOf(group: QaMineGroup): QaTaskKind[] {
  return QaTaskKind.options.filter(
    (kind) => group === QA_MINE_FILTER_ALL || GROUP_OF[kind] === group,
  );
}

/** 분류를 바꾼 뒤의 할 일 필터, 새 분류에 없는 종류면 전체 */
export function qaTaskFilterIn(
  group: QaMineGroup,
  filter: QaMineFilter,
): QaMineFilter {
  return qaTaskKindsOf(group).some((kind) => kind === filter)
    ? filter
    : QA_MINE_FILTER_ALL;
}

/** 분류와 할 일을 모두 만족하는 항목 */
export function filterQaTasks(
  items: readonly QaTask[],
  group: QaMineGroup,
  filter: QaMineFilter,
): QaTask[] {
  const kinds = qaTaskKindsOf(group);
  return items.filter(
    ({ kind }) =>
      kinds.includes(kind) &&
      (filter === QA_MINE_FILTER_ALL || kind === filter),
  );
}

function testStatus({ result }: QaTestTask) {
  return result === null
    ? { label: NOT_RUN, tone: 'neutral' as const }
    : { label: QA_TC_RESULT_LABEL[result], tone: 'info' as const };
}

/** 상태 칸 문구와 톤, 목록 화면과 같은 값 */
export function qaTaskStatus(task: QaTask): { label: string; tone: BadgeTone } {
  if (task.kind === QaTaskKind.enum.case) {
    return {
      label: QA_STATUS_LABEL[task.status],
      tone: QA_STATUS_TONE[task.status],
    };
  }
  if (task.kind === QaTaskKind.enum.test) {
    return testStatus(task);
  }
  return {
    label: QA_BUG_STATUS_LABEL[task.status],
    tone: QA_BUG_STATUS_TONE[task.status],
  };
}

/** 진행 칸, QA 건은 실행한 TC 수이고 리포트는 마지막 해결 회차와 배포 */
export function qaTaskProgress(task: QaTask): string {
  if (task.kind === QaTaskKind.enum.case) {
    return task.tcTotal === 0
      ? QA_EMPTY_LABEL
      : `TC ${task.tcDone} / ${task.tcTotal} 실행`;
  }
  if (task.kind === QaTaskKind.enum.test || task.fixRound === 0) {
    return QA_EMPTY_LABEL;
  }
  return [qaBugRoundLabel(task.bugKind, task.fixRound), task.deploy]
    .filter((part) => part)
    .join(META_SEP);
}

/** 최근 칸, 마감이 있는 QA 건은 마감 */
export function qaTaskRecent(task: QaTask): string {
  return task.kind === QaTaskKind.enum.case && task.dueOn !== null
    ? `마감 ${dueOnLabel(task.dueOn)}`
    : bugRecentLabel(task.updatedAt);
}
