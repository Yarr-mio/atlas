import {
  QaBugActivityType,
  type QaBugActivity,
  type QaBugActivityDetail,
} from '@polaris/schema';

type DetailType = QaBugActivityDetail['type'];

export type BugRecord<T extends DetailType> = Omit<QaBugActivity, 'detail'> & {
  detail: Extract<QaBugActivityDetail, { type: T }>;
};

function lastRecord<T extends DetailType>(
  activities: readonly QaBugActivity[],
  type: T,
): BugRecord<T> | null {
  const found = activities.findLast(({ detail }) => detail?.type === type);
  return found ? (found as BugRecord<T>) : null;
}

/** 마지막 재현 정보 보완 요청 */
export function reproRequestOf(activities: readonly QaBugActivity[]) {
  return lastRecord(activities, QaBugActivityType.ReproRequest);
}

/** 마지막 긴급 조치 기록 */
export function urgentRecordOf(activities: readonly QaBugActivity[]) {
  return lastRecord(activities, QaBugActivityType.UrgentAction);
}
