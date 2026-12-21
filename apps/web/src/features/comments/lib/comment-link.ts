import type { PlanningKind } from '@polaris/schema';

/** 대화가 달린 화면: 기획 문서 종류 또는 개발 문서(W11-07) */
export type CommentLinkPage = { kind: PlanningKind } | { devDocId: string };

export interface CommentLinkTarget {
  ws: string;
  projectKey: string;
  page: CommentLinkPage;
  threadId: string;
}

function pagePath(page: CommentLinkPage): string {
  return 'kind' in page
    ? `planning/${page.kind}`
    : `docs/${encodeURIComponent(page.devDocId)}`;
}

/** 댓글 링크(CM-6 · 0절 주소 `?thread=`): 열면 그 대화의 창이 뜬다 */
export function commentLinkUrl(
  origin: string,
  { ws, projectKey, page, threadId }: CommentLinkTarget,
): string {
  const path = `/w/${encodeURIComponent(ws)}/p/${encodeURIComponent(projectKey)}/${pagePath(page)}`;
  return `${origin}${path}?${new URLSearchParams({ thread: threadId }).toString()}`;
}
