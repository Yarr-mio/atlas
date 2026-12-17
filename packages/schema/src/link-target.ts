import { z } from 'zod';
import { AnchorKind } from './link.ts';
import { PlanningKind } from './project.ts';

/** `＋ 연결 추가`에서 고르는 유형(TR-1). 순서가 고르기 목록 순서다. 개발 문서 · API · ERD는 W12 */
export const LinkTargetKind = AnchorKind.extract([
  'requirement',
  'policy_row',
  'ia_node',
  'flow_step',
  'screen',
  'screen_element',
  'description_pin',
]);
export type LinkTargetKind = z.infer<typeof LinkTargetKind>;

export const LINK_TARGET_QUERY_MAX = 100;

/** 후보 찾기(TR-1): 유형이 없으면 모든 유형, 검색어는 이름 · 코드에서 찾는다 */
export const LinkTargetQuery = z.object({
  kind: LinkTargetKind.optional(),
  q: z.string().trim().max(LINK_TARGET_QUERY_MAX).optional(),
});
export type LinkTargetQuery = z.infer<typeof LinkTargetQuery>;

/** 연결 대상 하나를 가리키는 (문서, 항목) 쌍(ADR-003) */
export const LinkTargetRef = z.object({
  documentId: z.uuid(),
  itemKey: z.uuid(),
});
export type LinkTargetRef = z.infer<typeof LinkTargetRef>;

export const LINK_TARGET_LOOKUP_MAX = 200;

/** 연결 목록이 가리키는 대상들의 이름 · 코드 · 삭제 여부 묻기 */
export const LinkTargetLookup = z.object({
  items: z.array(LinkTargetRef).max(LINK_TARGET_LOOKUP_MAX),
});
export type LinkTargetLookup = z.infer<typeof LinkTargetLookup>;

/** 투영된 항목(anchor) 하나. 지운 항목도 마지막 이름 · 코드를 가진다(TR-5) */
export const LinkTarget = LinkTargetRef.extend({
  documentKind: PlanningKind,
  kind: AnchorKind,
  label: z.string(),
  code: z.string().nullable(),
  deleted: z.boolean(),
});
export type LinkTarget = z.infer<typeof LinkTarget>;

export const LinkTargetList = z.object({ items: z.array(LinkTarget) });
export type LinkTargetList = z.infer<typeof LinkTargetList>;

/** 이 항목을 가리키는 연결 하나(TR-3 근거 행): 가리키는 항목과 그 출발 항목. 연결은 출발 문서에 있다 */
export const LinkIncoming = z.object({
  target: LinkTargetRef,
  source: LinkTarget,
});
export type LinkIncoming = z.infer<typeof LinkIncoming>;

export const LinkIncomingList = z.object({ items: z.array(LinkIncoming) });
export type LinkIncomingList = z.infer<typeof LinkIncomingList>;
