import { accountApi } from '@/features/account-settings/api/api';
import { DevicesView } from '@/features/account-settings/components/DevicesView';
import { useDeviceSessions } from '@/features/account-settings/api/queries';
import { meKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';
import { useAction } from '@/shared/use-action';

/** 로그인 기기 탭: 세션 목록을 읽고 끊는다 */
export function DevicesSection() {
  const sessions = useDeviceSessions();
  const invalidate = useInvalidate();
  const action = useAction(() => invalidate(meKeys.sessions));

  if (!sessions.data) {
    return null;
  }
  return (
    <div className="flex flex-col gap-2">
      <DevicesView
        sessions={sessions.data.items}
        now={new Date()}
        busy={action.busy}
        onRevoke={(id) => void action.run(() => accountApi.revokeSession(id))}
        onRevokeOthers={() =>
          void action.run(() => accountApi.revokeOtherSessions())
        }
      />
      {action.message && (
        <p role="alert" className="text-body-sm text-text-danger">
          {action.message}
        </p>
      )}
    </div>
  );
}
