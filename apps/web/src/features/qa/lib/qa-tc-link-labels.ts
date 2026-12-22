import {
  LinkTargetKind,
  type PlanningKind,
  type QaTcRowLink,
} from '@polaris/schema';

export interface QaTcLinkCandidate {
  key: string;
  label: string;
  code: string | null;
  subtitle: string;
  link: QaTcRowLink;
}

export const QA_TC_LINK_ALL = 'all';
export const QA_TC_LINK_DEV_DOC = 'dev_doc';
export const QA_TC_LINK_BRANCH = 'branch';

export const QA_TC_KIND_LABEL: Readonly<Record<string, string>> = {
  requirement: 'PRD 요구사항',
  policy_row: '정책',
  ia_node: 'IA 항목',
  flow_step: '흐름 단계',
  screen: '화면',
  screen_element: '화면 요소',
  description_pin: '설명 핀',
};

export const QA_TC_DOC_LABEL: Readonly<Record<PlanningKind, string>> = {
  prd: 'PRD',
  ia: 'IA',
  policy: '정책 정의표',
  flow: '사용자 흐름',
  screens: '화면 설계',
};

export const QA_TC_LINK_KIND_OPTIONS = [
  { value: QA_TC_LINK_ALL, label: '전체' },
  ...LinkTargetKind.options.map((kind) => ({
    value: kind,
    label: QA_TC_KIND_LABEL[kind] ?? kind,
  })),
  { value: QA_TC_LINK_DEV_DOC, label: '개발 문서' },
  { value: QA_TC_LINK_BRANCH, label: '개발 브랜치' },
];
