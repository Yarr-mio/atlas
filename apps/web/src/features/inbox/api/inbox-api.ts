import { InboxCount, type InboxTab } from '@polaris/schema';
import {
  InboxList,
  type RespondChangeNoticeInput,
} from '@/features/inbox/lib/plan-change-contract';
import { apiRequest, NoContent } from '@/shared/api-client';

function inboxPath(ws: string) {
  return `/workspaces/${encodeURIComponent(ws)}/inbox`;
}

/** 나에게 온 요청(C17): 탭별 목록(R-3 커서) · 미해결 수 · 해결 · 기획 변경 응답(CD-23) */
export const inboxApi = {
  list: (ws: string, tab: InboxTab, cursor: string | null) => {
    const query = new URLSearchParams({ tab });
    if (cursor !== null) {
      query.set('cursor', cursor);
    }
    return apiRequest(`${inboxPath(ws)}?${query.toString()}`, InboxList);
  },
  count: (ws: string) => apiRequest(`${inboxPath(ws)}/count`, InboxCount),
  resolve: (ws: string, itemId: string) =>
    apiRequest(
      `${inboxPath(ws)}/${encodeURIComponent(itemId)}/resolve`,
      NoContent,
      { method: 'POST' },
    ),
  respond: (ws: string, itemId: string, input: RespondChangeNoticeInput) =>
    apiRequest(
      `${inboxPath(ws)}/${encodeURIComponent(itemId)}/response`,
      NoContent,
      { method: 'POST', body: JSON.stringify(input) },
    ),
};
