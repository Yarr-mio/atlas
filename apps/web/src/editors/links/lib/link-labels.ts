import type {
  AnchorKind,
  LinkTarget,
  LinkTargetKind,
  PlanningKind,
} from '@polaris/schema';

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
export type KindChoice = LinkTargetKind | typeof ALL_KINDS;

const NAME_SEPARATOR = ' · ';
const UNNAMED = '이름 없음';

/** "코드 · 이름". 둘 다 비면 "이름 없음" */
export function targetName({
  code,
  label,
}: Pick<LinkTarget, 'code' | 'label'>): string {
  const parts = [code ?? '', label].filter((part) => part !== '');
  return parts.length === 0 ? UNNAMED : parts.join(NAME_SEPARATOR);
}
