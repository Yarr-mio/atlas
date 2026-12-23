import { type LinkTarget, LinkTargetList } from '@polaris/schema';

/**
 * W12-01(#337)이 packages/schema에 만들 `GET /dev-docs/:devDocId/planning-links` 계약의 임시 모양(기획 항목 하나 =
 * LinkTarget과 같은 필드). 01이 머지되면 그 타입으로 바꾼다
 */
export const PlanningLinkList = LinkTargetList;
export type PlanningLinkList = LinkTargetList;
export type PlanningLink = LinkTarget;
