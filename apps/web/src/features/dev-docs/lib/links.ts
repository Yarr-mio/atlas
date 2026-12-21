import type { LinkProps } from '@tanstack/react-router';

export interface DevDocsParams {
  ws: string;
  projectKey: string;
}

/** 개발 문서 영역 첫 화면 `/w/:ws/p/:key/docs` */
export function devDocsLink(params: DevDocsParams): LinkProps {
  return { to: '/w/$ws/p/$projectKey/docs', params };
}

/** 새 문서 창(D03) `/w/:ws/p/:key/docs/new` */
export function newDevDocLink(params: DevDocsParams): LinkProps {
  return { to: '/w/$ws/p/$projectKey/docs/new', params };
}

/** 문서 하나 `/w/:ws/p/:key/docs/:devDocId`(IA-4, id는 dev_doc id) */
export function devDocLink(params: DevDocsParams, devDocId: string): LinkProps {
  return {
    to: '/w/$ws/p/$projectKey/docs/$devDocId',
    params: { ...params, devDocId },
  };
}

/** 문서 하나의 주소 search: 댓글 링크 · 받은함 멘션 `?thread=<대화 id>`(CM-6, W11-07) */
export interface DevDocSearch {
  thread?: string;
}

/** 모르는 값 · 빈 값은 뺀다 */
export function parseDevDocSearch(
  search: Record<string, unknown>,
): DevDocSearch {
  const thread = search['thread'];
  return typeof thread === 'string' && thread !== '' ? { thread } : {};
}
