import {
  useQaTcDisconnectNotice,
  useQaTcRejectedNotice,
} from '@/features/qa/hooks/use-qa-tc-notices';
import {
  QA_TC_REJECTED_TEXT,
  syncStatusLabel,
} from '@/features/qa/lib/qa-tc-view';
import { ConnectionStatus, type CollabConnection } from '@/shared/collab';
import { Badge, Toast } from '@/ui';

const DISCONNECTED =
  '연결이 끊겼습니다. 지금 편집하는 내용은 아직 반영되지 않았습니다.';
const DENIED = 'TC 문서에 연결할 수 없습니다. 접근 권한을 확인해 주세요.';

export function QaTcStatus({
  connection,
  readOnly,
}: {
  connection: CollabConnection;
  readOnly: boolean;
}) {
  const rejected = useQaTcRejectedNotice(connection.storeRejected);
  const disconnected = useQaTcDisconnectNotice(connection);
  const label = syncStatusLabel({
    synced: connection.synced,
    pending: connection.pending,
    disconnected:
      connection.denied !== null ||
      (connection.loaded &&
        connection.status === ConnectionStatus.Disconnected),
  });
  return (
    <>
      <div className="flex items-center gap-2 text-caption text-text-secondary">
        <span role="status">{label}</span>
        {readOnly && <Badge tone="neutral">읽기 전용</Badge>}
      </div>
      {(disconnected.open || rejected.open) && (
        <div className="fixed bottom-8 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-2">
          {disconnected.open && (
            <Toast tone="danger" onDismiss={disconnected.dismiss}>
              {connection.denied === null ? DISCONNECTED : DENIED}
            </Toast>
          )}
          {rejected.open && (
            <Toast tone="danger" onDismiss={rejected.dismiss}>
              {QA_TC_REJECTED_TEXT}
            </Toast>
          )}
        </div>
      )}
    </>
  );
}
