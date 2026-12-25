import {
  type QaBlockerCondition,
  type QaBlockerState,
  type QaCase,
  type QaCaseActivity,
  QaCaseActivityType,
  QaCaseStatus,
  qaCompletionRequestable,
  type QaOpenBugCondition,
} from '@polaris/schema';
import { QA_BUG_SEVERITY_LABEL } from '@/features/qa/lib/bug-labels';

const SHOWN_MAX = 5;
const SEP = ' · ';
const NO_BLOCKER = '배포 차단으로 표시한 TC 없음';
const NO_OPEN_BUG = '열린 리포트 없음';

const BLOCKER_STATE_LABEL: Record<QaBlockerState, string> = {
  fail: '실패',
  in_progress: '진행 중',
  not_run: '미실행',
};

export const QA_ACTIVITY_LABEL: Record<QaCaseActivityType, string> = {
  completion_requested: '완료 요청',
  completion_confirmed: '완료 확인',
  completion_returned: '되돌리기',
};

/** 앞의 몇 개만 잇고 나머지는 개수로 표시 */
function joinShown(names: readonly string[]): string {
  const rest = names.length - SHOWN_MAX;
  const shown = names.slice(0, SHOWN_MAX).join(SEP);
  return rest > 0 ? `${shown} 외 ${rest}` : shown;
}

/** 통과 수와 통과하지 못한 TC, 예 11 / 12 · TC-07 실패 */
export function blockerDetail(condition: QaBlockerCondition): string {
  if (condition.total === 0) {
    return NO_BLOCKER;
  }
  const count = `${condition.passed} / ${condition.total}`;
  if (condition.remaining.length === 0) {
    return count;
  }
  const names = condition.remaining.map(
    ({ key, state }) => `${key} ${BLOCKER_STATE_LABEL[state]}`,
  );
  return `${count}${SEP}${joinShown(names)}`;
}

/** 열린 리포트 번호와 심각도 */
export function openBugDetail(condition: QaOpenBugCondition): string {
  if (condition.open.length === 0) {
    return NO_OPEN_BUG;
  }
  return joinShown(
    condition.open.map(
      ({ key, severity }) => `${key} ${QA_BUG_SEVERITY_LABEL[severity]}`,
    ),
  );
}

/** 담당자이고 확인 대기나 완료가 아니면 완료 요청 가능 */
export function canRequestCompletion(
  meId: string | undefined,
  item: Pick<QaCase, 'status' | 'assignees'>,
): boolean {
  return (
    qaCompletionRequestable(item.status) &&
    item.assignees.some(({ userId }) => userId === meId)
  );
}

/** 확인 대기나 완료일 때 보여 줄 마지막 완료 요청 */
export function currentRequest(
  status: QaCaseStatus,
  activities: readonly QaCaseActivity[],
): QaCaseActivity | undefined {
  if (qaCompletionRequestable(status)) {
    return undefined;
  }
  return activities.findLast(
    ({ type }) => type === QaCaseActivityType.enum.completion_requested,
  );
}
