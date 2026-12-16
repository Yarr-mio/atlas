import type { AcceptanceFields, FeatureSpecField } from '@polaris/schema';

/** 기능 명세 핵심 칸(SP-3 `기능 편집`) 이름 */
export const FEATURE_CORE_LABEL = {
  name: '기능 이름',
  condition: '실행 조건',
  trigger: '트리거',
  action: '동작',
  result: '결과',
  exception: '예외',
  description: '설명',
} as const satisfies Partial<Record<FeatureSpecField, string>>;

/** 기획 의도 칸(SP-8) 이름 */
export const FEATURE_INTENT_LABEL = {
  problem: '해결할 문제',
  basis: '근거 또는 가정',
  related: '관련 문서 · 항목',
} as const satisfies Partial<Record<FeatureSpecField, string>>;

/** 인수 기준 칸(SP-7) 이름 */
export const ACCEPTANCE_LABEL: Readonly<
  Record<keyof AcceptanceFields, string>
> = {
  condition: '조건',
  action: '행동',
  expected: '기대 결과',
};

export type FeatureCoreField = keyof typeof FEATURE_CORE_LABEL;
export type FeatureIntentField = keyof typeof FEATURE_INTENT_LABEL;

/** 펼친 기능 명세에 보이는 칸(이름은 머리에 있어 뺀다) */
export const FEATURE_DETAIL_FIELDS: readonly Exclude<
  FeatureCoreField,
  'name'
>[] = ['condition', 'trigger', 'action', 'result', 'exception', 'description'];

export const FEATURE_CORE_FIELDS = Object.keys(
  FEATURE_CORE_LABEL,
) as FeatureCoreField[];
export const FEATURE_INTENT_FIELDS = Object.keys(
  FEATURE_INTENT_LABEL,
) as FeatureIntentField[];

/** 이름 없는 기능 · 상태 · 설명을 보일 글 */
export const UNNAMED_FEATURE = '이름 없는 기능';
