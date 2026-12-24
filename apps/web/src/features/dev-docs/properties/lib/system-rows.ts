import {
  DEV_DOC_CATEGORY_LABEL,
  type DevDocKind,
  type DevDocProperties,
} from '@polaris/schema';
import { repositoryLabel } from '@/features/dev-docs/properties/lib/branch-repository';

/** 공통 고정 문서 종류 이름(D-14) */
const KIND_LABEL: Readonly<Record<DevDocKind, string>> = {
  markdown: '자유 문서',
  api_spec: 'API 명세',
  erd: 'ERD',
  architecture: '아키텍처 개요',
  environment: '환경 · 배포',
};
export const REPOSITORY_LABEL = '레포';

export interface SystemRow {
  label: string;
  value: string;
}

/**
 * 경로에서 나오는 시스템 속성(D-3). 레포만 패널에서 폴더째 바꾼다(D-7). 맨 앞은 프로젝트(D01 · D4),
 * 브랜치 폴더 문서는 레포 · 브랜치 · 카테고리 · 날짜, 공통 문서는 종류 · 날짜
 */
export function systemRows(
  properties: DevDocProperties,
  projectKey: string,
): SystemRow[] {
  const project = { label: '프로젝트', value: projectKey };
  const date = properties.date
    ? [{ label: '날짜', value: properties.date }]
    : [];
  if (properties.branch === null || properties.category === null) {
    return [
      project,
      { label: '종류', value: KIND_LABEL[properties.kind] },
      ...date,
    ];
  }
  return [
    project,
    {
      label: REPOSITORY_LABEL,
      value: repositoryLabel(properties.repository),
    },
    { label: '브랜치', value: properties.branch.name },
    { label: '카테고리', value: DEV_DOC_CATEGORY_LABEL[properties.category] },
    ...date,
  ];
}
