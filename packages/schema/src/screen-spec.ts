import { z } from 'zod';
import { DocItem } from './document.ts';

/**
 * 연결 명세(명세 10절) 항목 종류. 레이어 노드가 아니라 화면 설계 문서 안에서 노드 · 디스크립션에 붙는다.
 * policy_use는 공통 정책 참조(SP-6 · SP-9)
 */
export const ScreenSpecType = z.enum([
  'screen_state',
  'feature_spec',
  'feature_use',
  'acceptance_criterion',
  'policy_use',
]);
export type ScreenSpecType = z.infer<typeof ScreenSpecType>;

/** 화면 상태 종류(SP-2) */
export const ScreenStateKind = z.enum([
  'default',
  'loading',
  'empty',
  'error',
  'done',
  'permission',
  'other',
]);
export type ScreenStateKind = z.infer<typeof ScreenStateKind>;

/** 화면 상태(SP-2): 고른 화면 · 요소(owner)에 붙는 이름 · 종류 */
export const ScreenStateItem = DocItem.extend({
  type: z.literal(ScreenSpecType.enum.screen_state),
  owner: z.uuid(),
  name: z.string(),
  kind: ScreenStateKind,
});

/** 기능 명세 글 칸(SP-3) + 기획 의도(SP-8). 칸마다 따로라 동시 편집이 합쳐진다 */
export const FeatureSpecFields = z.object({
  name: z.string(),
  condition: z.string(),
  trigger: z.string(),
  action: z.string(),
  result: z.string(),
  exception: z.string(),
  description: z.string(),
  /** 기획 의도: 해결할 문제 */
  problem: z.string(),
  /** 기획 의도: 근거 또는 가정 */
  basis: z.string(),
  /** 기획 의도: 관련 문서 · 항목(문서 간 연결은 W08, 지금은 글) */
  related: z.string(),
});
export type FeatureSpecFields = z.infer<typeof FeatureSpecFields>;
export type FeatureSpecField = keyof FeatureSpecFields;
export const FEATURE_SPEC_FIELDS = FeatureSpecFields.keyof().options;

/** 기능 명세(FSD, SP-3). 어느 화면 · 요소 · 설명에 쓰이는지는 feature_use가 잇는다(`기존 기능 연결`로 재사용) */
export const FeatureSpecItem = DocItem.extend({
  type: z.literal(ScreenSpecType.enum.feature_spec),
  ...FeatureSpecFields.shape,
});

/** 기능 명세 ↔ 화면 · 요소 · 디스크립션(target). 같은 쌍은 하나만 둔다 */
export const FeatureUseItem = DocItem.extend({
  type: z.literal(ScreenSpecType.enum.feature_use),
  feature: z.uuid(),
  target: z.uuid(),
});

/** 인수 기준 칸(SP-7) */
export const AcceptanceFields = z.object({
  condition: z.string(),
  action: z.string(),
  expected: z.string(),
});
export type AcceptanceFields = z.infer<typeof AcceptanceFields>;
export const ACCEPTANCE_FIELDS = AcceptanceFields.keyof().options;

/** 인수 기준(SP-7): 기능 명세 하나에 여러 개 */
export const AcceptanceItem = DocItem.extend({
  type: z.literal(ScreenSpecType.enum.acceptance_criterion),
  feature: z.uuid(),
  ...AcceptanceFields.shape,
});

/** 공통 정책 참조의 확인값(seen) 모양: 정책 행의 열 id → 평문 */
export const PolicyUseSeen = z.record(z.string(), z.string());
export type PolicyUseSeen = z.infer<typeof PolicyUseSeen>;

/**
 * 공통 정책 참조(SP-6 · SP-9): 화면 · 요소 · 기능 명세(owner)가 정책 정의표의 행을 가리킨다. 원본은 그 행이다(DEC-06).
 * seen은 마지막으로 확인한 행 내용(정규화 JSON). 지금 행과 다르면 "변경 확인 필요"
 */
export const PolicyUseItem = DocItem.extend({
  type: z.literal(ScreenSpecType.enum.policy_use),
  owner: z.uuid(),
  policyDocument: z.uuid(),
  policyRow: z.uuid(),
  seen: z.string(),
});

export const ScreenSpecItem = z.discriminatedUnion('type', [
  ScreenStateItem,
  FeatureSpecItem,
  FeatureUseItem,
  AcceptanceItem,
  PolicyUseItem,
]);
export type ScreenSpecItem = z.infer<typeof ScreenSpecItem>;

/** 이미지 영역 한 변 최대(%) */
export const IMAGE_REGION_MAX = 100;
const Percent = z.number().min(0).max(IMAGE_REGION_MAX);

/** 이미지 영역(SP-5): 이미지 노드 왼쪽 위 기준 %(왼쪽 · 위 · 너비 · 높이). 디스크립션이 이미지 일부를 가리킨다 */
export const ImageRegion = z
  .object({
    left: Percent,
    top: Percent,
    width: Percent,
    height: Percent,
  })
  .refine(
    (region) =>
      region.left + region.width <= IMAGE_REGION_MAX &&
      region.top + region.height <= IMAGE_REGION_MAX,
    { message: '이미지 영역은 이미지 밖으로 나갈 수 없다' },
  );
export type ImageRegion = z.infer<typeof ImageRegion>;

/** 디스크립션에 저장하는 이미지 영역 칸(칸마다 따로). 넷 다 있을 때만 영역이 있다 */
export const ImageRegionFields = {
  regionLeft: Percent.optional(),
  regionTop: Percent.optional(),
  regionWidth: Percent.optional(),
  regionHeight: Percent.optional(),
};
