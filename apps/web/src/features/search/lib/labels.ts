import type { AnchorKind } from '@polaris/schema';

/** 항목(anchor) 종류의 보이는 이름. Command/Item의 Meta 자리 */
export const ANCHOR_KIND_LABEL: Readonly<Record<AnchorKind, string>> = {
  requirement: '요구사항',
  ia_node: 'IA 항목',
  policy_row: '정책 행',
  flow_step: '흐름 단계',
  screen: '화면',
  section: 'PRD 절',
};

/** Command/Item의 Kind 자리 */
export const EntryKindLabel = {
  Document: '기획 문서',
  Item: '기획 항목',
  Command: '명령',
} as const;

export const SectionLabel = {
  Recent: '최근 연 문서',
  Others: '다른 프로젝트',
  Commands: '명령',
  CurrentSuffix: '지금 프로젝트',
} as const;
