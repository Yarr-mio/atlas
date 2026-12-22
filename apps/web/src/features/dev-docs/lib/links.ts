import type { LinkProps } from '@tanstack/react-router';

export interface DevDocsParams {
  ws: string;
  projectKey: string;
}

/** 개발 문서 영역 첫 화면 `/w/:ws/p/:key/docs` */
export function devDocsLink(params: DevDocsParams): LinkProps {
  return { to: '/w/$ws/p/$projectKey/docs', params };
}

/** 새 문서 창을 공통 문서 위치로 여는 검색 값 `?at=common` */
const COMMON_AT = 'common';

export interface NewDevDocSearch {
  at?: typeof COMMON_AT;
}

export function parseNewDevDocSearch(
  search: Record<string, unknown>,
): NewDevDocSearch {
  return search.at === COMMON_AT ? { at: COMMON_AT } : {};
}

export function opensAtCommon(search: NewDevDocSearch): boolean {
  return search.at === COMMON_AT;
}

/** 새 문서 창(D03) `/w/:ws/p/:key/docs/new`. common이면 위치가 공통 문서로 정해져 열린다 */
export function newDevDocLink(
  params: DevDocsParams,
  common = false,
): LinkProps {
  return {
    to: '/w/$ws/p/$projectKey/docs/new',
    params,
    search: common ? { at: COMMON_AT } : {},
  };
}

/** 문서 하나 `/w/:ws/p/:key/docs/:devDocId`(IA-4, id는 dev_doc id) */
export function devDocLink(params: DevDocsParams, devDocId: string): LinkProps {
  return {
    to: '/w/$ws/p/$projectKey/docs/$devDocId',
    params: { ...params, devDocId },
  };
}
