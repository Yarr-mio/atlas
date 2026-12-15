import { NOTICE_COPY } from '@/features/document-presence/lib/notice-copy';
import { useDisconnectNotice } from '@/features/document-presence/hooks/use-disconnect-notice';
import { useLeaveGuard } from '@/features/document-presence/hooks/use-leave-guard';
import { useStoreRejectedNotice } from '@/features/document-presence/hooks/use-store-rejected-notice';
import type { CollabConnection } from '@/shared/collab';
import { Toast } from '@/ui';

export interface ConnectionNoticesProps {
  connection: CollabConnection;
}

/** 연결 끊김 토스트(C19 · I04) · 저장 실패 토스트(LB-6c) · 이탈 확인(LB-6b). 화면 아래 가운데 */
export function ConnectionNotices({ connection }: ConnectionNoticesProps) {
  const disconnected = useDisconnectNotice(connection);
  const rejected = useStoreRejectedNotice(connection.storeRejected);
  useLeaveGuard(connection.pending);
  if (!disconnected.open && !rejected.open) {
    return null;
  }
  return (
    <div className="fixed bottom-8 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2">
      {disconnected.open && (
        <Toast tone="danger" onDismiss={disconnected.dismiss}>
          {NOTICE_COPY.disconnected}
        </Toast>
      )}
      {rejected.open && (
        <Toast tone="danger" onDismiss={rejected.dismiss}>
          {NOTICE_COPY.storeRejected}
        </Toast>
      )}
    </div>
  );
}
