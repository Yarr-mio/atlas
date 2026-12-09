import { useCallback } from 'react';
import { accountApi } from '@/features/account-settings/api';
import { DevicesView } from '@/features/account-settings/DevicesView';
import { useAction } from '@/features/account-settings/useAction';
import { useResource } from '@/features/account-settings/useResource';

/** 로그인 기기 탭: 세션 목록을 읽고 끊는다 */
export function DevicesSection() {
  const load = useCallback(() => accountApi.sessions(), []);
  const sessions = useResource(load);
  const action = useAction(sessions.reload);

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
