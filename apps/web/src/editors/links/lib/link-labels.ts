import {
  type AnchorKind,
  ContractKind,
  LinkTargetKind,
  type PlanningKind,
} from '@polaris/schema';
import { CONTRACT_KIND_LABEL } from '@/editors/links/dev/lib/contract-labels';

/** 연결 유형 이름(TR-1 · C01-2 행 왼쪽 칸) */
export const ANCHOR_KIND_LABEL: Readonly<Record<AnchorKind, string>> = {
  requirement: 'PRD 요구사항',
  policy_row: '정책',
  ia_node: 'IA 항목',
  flow_step: '흐름 단계',
  screen: '화면',
  screen_element: '화면 요소',
  description_pin: '설명 핀',
  section: 'PRD 절',
  dev_doc: '개발 문서',
};

/** 후보 줄 아래 문서 종류 */
export const DOCUMENT_KIND_LABEL: Readonly<Record<PlanningKind, string>> = {
  prd: 'PRD',
  ia: 'IA',
  policy: '정책 정의표',
  flow: '사용자 흐름',
  screens: '화면 설계',
};

/** 지운 항목 자리 글자(TR-5) */
export const DELETED_LABEL = '삭제된 항목';

/** 유형 고르기의 "전체" 값 */
export const ALL_KINDS = 'all';
/** 유형 고르기의 "개발 문서"(CD-3). 기획 항목이 아니라 개발 문서 트리에서 찾는다 */
export const DEV_DOC_KIND = 'dev_doc';
export type KindChoice =
  LinkTargetKind | ContractKind | typeof ALL_KINDS | typeof DEV_DOC_KIND;

export const KIND_CHOICE_LABEL: Readonly<Record<KindChoice, string>> = {
  ...ANCHOR_KIND_LABEL,
  ...CONTRACT_KIND_LABEL,
  [ALL_KINDS]: '전체',
};

/** 기획 항목끼리 잇는 곳의 유형(TR-1) */
export const PLANNING_CHOICES: readonly KindChoice[] = [
  ALL_KINDS,
  ...LinkTargetKind.options,
];
/** 엔드포인트 · 테이블만 잇는 곳의 유형(CD-8) */
export const CONTRACT_CHOICES: readonly ContractKind[] = ContractKind.options;
/** 개발 문서 · 엔드포인트 · 테이블도 잇는 FR의 유형(CD-3 · CD-8) */
export const REQUIREMENT_CHOICES: readonly KindChoice[] = [
  ...PLANNING_CHOICES,
  DEV_DOC_KIND,
  ...CONTRACT_CHOICES,
];

const NAME_SEPARATOR = ' · ';
export const UNNAMED = '이름 없음';

/** "코드 · 이름". 둘 다 비면 "이름 없음" */
export function targetName({
  code,
  label,
}: {
  code?: string | null;
  label: string;
}): string {
  const parts = [code ?? '', label].filter((part) => part !== '');
  return parts.length === 0 ? UNNAMED : parts.join(NAME_SEPARATOR);
}
