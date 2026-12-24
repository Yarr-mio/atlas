import { z } from 'zod';

/** 재현 필요로 돌려보내는 이유 */
export const QaBugReproReason = z.enum(['not_reproducible', 'missing_info']);
export type QaBugReproReason = z.infer<typeof QaBugReproReason>;

export const QA_BUG_REPRO_REASON_LABEL: Readonly<
  Record<QaBugReproReason, string>
> = {
  not_reproducible: '재현 불가',
  missing_info: '정보 부족',
};

/** 이전 값과 바뀐 값을 남기는 칸 */
export const QaBugChangeField = z.enum([
  'title',
  'feature_area',
  'severity',
  'urgent',
  'environment',
  'owner_part',
  'device_info',
  'repro',
  'repro_steps',
  'expected_result',
  'actual_result',
  'current_ui',
  'expected_after',
  'wanted_change',
  'request_reason',
  'keep_impact',
  'symptom',
  'impact_scope',
  'follow_up',
  'urgent_action',
  'root_action',
  'links',
  'attachments',
]);
export type QaBugChangeField = z.infer<typeof QaBugChangeField>;

export const QaBugChange = z.object({
  field: QaBugChangeField,
  before: z.string().nullable(),
  after: z.string().nullable(),
});
export type QaBugChange = z.infer<typeof QaBugChange>;

export const QaBugActivityType = {
  ReproRequest: 'repro_request',
  Supplement: 'supplement',
  Resubmit: 'resubmit',
  UrgentAction: 'urgent_action',
} as const;

/** 문장 외에 화면이 읽는 기록 값, 일반 기록은 null */
export const QaBugActivityDetail = z.discriminatedUnion('type', [
  z.object({
    type: z.literal(QaBugActivityType.ReproRequest),
    reason: QaBugReproReason,
    memo: z.string(),
  }),
  z.object({
    type: z.literal(QaBugActivityType.Supplement),
    changes: z.array(QaBugChange),
  }),
  z.object({ type: z.literal(QaBugActivityType.Resubmit) }),
  z.object({
    type: z.literal(QaBugActivityType.UrgentAction),
    changes: z.array(QaBugChange),
  }),
]);
export type QaBugActivityDetail = z.infer<typeof QaBugActivityDetail>;

interface ActivityLike {
  actor: { userId: string };
  detail: QaBugActivityDetail | null;
}

/** 마지막 보완 요청 뒤 보고자의 보완이나 기록 유무, 요청 값이 없는 예전 기록은 통과 */
export function qaBugSupplemented(
  activities: readonly ActivityLike[],
  reporterId: string,
): boolean {
  const last = activities.findLastIndex(
    ({ detail }) => detail?.type === QaBugActivityType.ReproRequest,
  );
  return (
    last < 0 ||
    activities.slice(last + 1).some(({ actor }) => actor.userId === reporterId)
  );
}
