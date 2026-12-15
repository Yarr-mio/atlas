import { ErrorCode, type InvitePreview, type Me } from '@polaris/schema';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { EmailMismatchCard, logout } from '@/features/auth';
import { inviteApi } from '@/features/invite/api/api';
import {
  InviteCard,
  InviteUnavailableCard,
} from '@/features/invite/components/InviteCards';
import { ApiError, errorMessage } from '@/shared/api-client';
import { inviteKeys } from '@/shared/query/keys';

const FALLBACK_MESSAGE = '초대를 처리하지 못했습니다. 다시 시도해 주세요.';

export interface InvitePageProps {
  onLogin: () => void;
  onAccepted: (workspaceSlug: string) => void;
  onDeclined: () => void;
  onLinkMethods: () => void;
}

interface Loaded {
  invite: InvitePreview;
  me: Me | null;
}

// 리뷰(2026-12-17): 본문을 shared/api-client의 errorMessage로 바꿨다
const messageOf = (cause: unknown): string =>
  errorMessage(cause, FALLBACK_MESSAGE);

function isMismatch(cause: unknown): boolean {
  return (
    cause instanceof ApiError && cause.code === ErrorCode.InviteEmailMismatch
  );
}

/** 수락: 로그인 전이면 로그인으로, 실패는 이유를 남긴다(K03 판정에 쓴다) */
function useAccept(
  me: Me | null | undefined,
  onLogin: () => void,
  onAccepted: (workspaceSlug: string) => void,
) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<unknown>();
  const accept = async () => {
    if (!me) {
      onLogin();
      return;
    }
    setBusy(true);
    try {
      onAccepted((await inviteApi.accept()).workspaceSlug);
    } catch (cause) {
      setFailure(cause);
    } finally {
      setBusy(false);
    }
  };
  return { busy, failure, accept };
}

/** 보관한 초대(AC-7)를 보여 주고 수락한다. 로그인 전이면 로그인을 거쳐 이 화면으로 돌아온다 */
export function InvitePage({
  onLogin,
  onAccepted,
  onDeclined,
  onLinkMethods,
}: InvitePageProps) {
  const loaded = useQuery({
    queryKey: inviteKeys.current,
    queryFn: async (): Promise<Loaded> => ({
      invite: await inviteApi.current(),
      me: await inviteApi.me(),
    }),
  });
  const { busy, failure, accept } = useAccept(
    loaded.data?.me,
    onLogin,
    onAccepted,
  );

  if (loaded.error) {
    return (
      <InviteUnavailableCard
        message={messageOf(loaded.error)}
        onHome={onDeclined}
      />
    );
  }
  if (!loaded.data) {
    return null;
  }
  const { invite, me } = loaded.data;

  if (me && invite.email && isMismatch(failure)) {
    return (
      <EmailMismatchCard
        invitedEmail={invite.email}
        accountEmail={me.email}
        onLinkMethods={onLinkMethods}
        onOtherAccount={() => void logout().then(onLogin)}
      />
    );
  }

  return (
    <InviteCard
      invite={invite}
      busy={busy}
      message={failure === undefined ? undefined : messageOf(failure)}
      onAccept={() => void accept()}
      onDecline={() => void inviteApi.decline().then(onDeclined)}
    />
  );
}
