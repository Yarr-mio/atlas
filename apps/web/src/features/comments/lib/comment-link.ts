import type { PlanningKind } from '@polaris/schema';

export interface CommentLinkTarget {
  ws: string;
  projectKey: string;
  kind: PlanningKind;
  threadId: string;
}

/** 댓글 링크(CM-6 · 0절 주소 `?thread=`): 열면 그 대화의 창이 뜬다 */
export function commentLinkUrl(
  origin: string,
  { ws, projectKey, kind, threadId }: CommentLinkTarget,
): string {
  const path = `/w/${encodeURIComponent(ws)}/p/${encodeURIComponent(projectKey)}/planning/${kind}`;
  return `${origin}${path}?${new URLSearchParams({ thread: threadId }).toString()}`;
}
