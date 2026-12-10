import { createRoute, useNavigate } from '@tanstack/react-router';
import { useCallback } from 'react';
import { HoldInvite, InvitePage } from '@/features/invite';
import { rootRoute } from '@/routes/root';

function InviteRoute() {
  const navigate = useNavigate();
  return (
    <InvitePage
      onLogin={() => void navigate({ to: '/login', search: {} })}
      onAccepted={(slug) =>
        void navigate({
          to: '/w/$ws/settings',
          params: { ws: slug },
          search: { tab: 'members' },
        })
      }
      onDeclined={() => void navigate({ to: '/' })}
      onLinkMethods={() =>
        void navigate({ to: '/me/settings', search: { tab: 'login' } })
      }
    />
  );
}

/** A03 · K03: 보관한 초대를 보여 주고 수락한다 */
export const inviteRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'invite',
  component: InviteRoute,
});

function HoldInviteRoute() {
  const { token } = holdInviteRoute.useParams();
  const navigate = useNavigate();
  const onHeld = useCallback(
    () => void navigate({ to: '/invite', replace: true }),
    [navigate],
  );
  return (
    <HoldInvite
      token={token}
      onHeld={onHeld}
      onHome={() => void navigate({ to: '/' })}
    />
  );
}

/** 초대 메일 · 링크로 들어오는 주소: 토큰을 서버에 보관하고 URL에서 지운다 (AC-7) */
export const holdInviteRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'invite/$token',
  component: HoldInviteRoute,
});
