import type { LoginRejection } from '@polaris/schema';
import { useCallback } from 'react';
import { accountApi } from '@/features/account-settings/api/api';
import { LINK_ERROR_MESSAGE } from '@/features/account-settings/lib/link-errors';
import { LoginMethodsView } from '@/features/account-settings/components/LoginMethodsView';
import { useIdentities } from '@/features/account-settings/api/queries';
import { meKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';
import { useAction } from '@/shared/use-action';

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
  const identities = useIdentities();
  const invalidate = useInvalidate();
  const done = useCallback(() => {
    invalidate(meKeys.identities);
    onAccountChanged();
  }, [invalidate, onAccountChanged]);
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
