import type { InboxItem } from '@polaris/schema';

/** 승인 · 승인 취소 → 그 문서의 버전 목록(C13). 문서 화면이 `?versions=true`를 받아 목록 창을 연다 */
export function inboxTarget(ws: string, item: InboxItem) {
  const { projectKey, documentKind } = item.version;
  return {
    to: '/w/$ws/p/$projectKey/planning/$kind',
    params: { ws, projectKey, kind: documentKind },
    search: { versions: true },
  } as const;
}
