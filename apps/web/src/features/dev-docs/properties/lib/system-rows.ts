import {
  DEV_DOC_CATEGORY_LABEL,
  type DevDocKind,
  type DevDocProperties,
} from '@polaris/schema';

/** 공통 고정 문서 종류 이름(D-14) */
const KIND_LABEL: Readonly<Record<DevDocKind, string>> = {
  markdown: '자유 문서',
  api_spec: 'API 명세',
  erd: 'ERD',
  architecture: '아키텍처 개요',
  environment: '환경 · 배포',
};
const NO_REPOSITORY = '레포 없음';

export interface SystemRow {
  label: string;
  value: string;
}

/**
 * 경로에서 나오는 시스템 속성(수정 불가, D-3). 맨 앞은 프로젝트(D01 · D4),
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
      label: '레포',
      value: properties.repository
        ? `${properties.repository.alias} · ${properties.repository.fullName}`
        : NO_REPOSITORY,
    },
    { label: '브랜치', value: properties.branch.name },
    { label: '카테고리', value: DEV_DOC_CATEGORY_LABEL[properties.category] },
    ...date,
  ];
}

/** 태그 하나 더하기. 빈 값 · 이미 있는 태그는 그대로 */
export function addTag(tags: readonly string[], input: string): string[] {
  const tag = input.trim();
  return tag === '' || tags.includes(tag) ? [...tags] : [...tags, tag];
}
