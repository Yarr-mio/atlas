import { useNavigate } from '@tanstack/react-router';
import { useCallback } from 'react';
import { inboxApi } from '@/features/inbox/api/inbox-api';
import { inboxTarget } from '@/features/inbox/lib/inbox-target';
import {
  INBOX_RESOLVES_ON_OPEN,
  type InboxItem,
} from '@/features/inbox/lib/plan-change-contract';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

/** 항목을 누르면: 열면 해결되는 종류는 해결하고(알림 노트 2절) 대상으로 이동한 뒤 팝오버를 닫는다 */
export function useOpenInboxItem(ws: string, close: () => void) {
  const navigate = useNavigate();
  const invalidate = useInvalidate();
  return useCallback(
    (item: InboxItem) => {
      if (INBOX_RESOLVES_ON_OPEN[item.kind] && item.resolvedAt === null) {
        void inboxApi
          .resolve(ws, item.id)
          .catch(() => undefined)
          .finally(() => invalidate(wsKeys.inbox(ws)));
      }
      close();
      void navigate(inboxTarget(ws, item));
    },
    [ws, close, navigate, invalidate],
  );
}
