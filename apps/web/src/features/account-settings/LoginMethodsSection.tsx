import type { LoginRejection } from '@polaris/schema';
import { useCallback } from 'react';
import { accountApi } from '@/features/account-settings/api';
import { LINK_ERROR_MESSAGE } from '@/features/account-settings/link-errors';
import { LoginMethodsView } from '@/features/account-settings/LoginMethodsView';
import { useAction } from '@/features/account-settings/useAction';
import { useResource } from '@/features/account-settings/useResource';

export interface LoginMethodsSectionProps {
  accountEmail: string;
  linkError?: LoginRejection;
  onAccountChanged: () => void;
}

/** 로그인 방법 탭: 수단 목록을 읽고 해제 · 계정 이메일 변경을 보낸다 */
export function LoginMethodsSection({
  accountEmail,
  linkError,
  onAccountChanged,
}: LoginMethodsSectionProps) {
  const load = useCallback(() => accountApi.identities(), []);
  const identities = useResource(load);
  const { reload } = identities;
  const done = useCallback(() => {
    reload();
    onAccountChanged();
  }, [reload, onAccountChanged]);
  const action = useAction(done);

  if (!identities.data) {
    return null;
  }
  return (
    <LoginMethodsView
      identities={identities.data.items}
      accountEmail={accountEmail}
      message={action.message ?? (linkError && LINK_ERROR_MESSAGE[linkError])}
      busy={action.busy}
      onUnlink={(id) => void action.run(() => accountApi.unlink(id))}
      onChangeEmail={(email) =>
        void action.run(() => accountApi.updateMe({ email }))
      }
    />
  );
}
