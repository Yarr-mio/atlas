import { AgentGrantType } from '@polaris/schema';
import { accountApi } from '@/features/account-settings/api/api';
import { useMyAgentGrants } from '@/features/account-settings/api/queries';
import { ConnectedAppsView } from '@/features/account-settings/components/ConnectedAppsView';
import { meKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';
import { useAction } from '@/shared/use-action';

export interface ConnectedAppsSectionProps {
  onOpenPat?: () => void;
}

/** 연결된 앱 탭: OAuth 2.1 grant만 추려 보여 주고 해제한다 */
export function ConnectedAppsSection({ onOpenPat }: ConnectedAppsSectionProps) {
  const grants = useMyAgentGrants();
  const invalidate = useInvalidate();
  const action = useAction(() => invalidate(meKeys.agentGrants));

  if (!grants.data) {
    return null;
  }
  const oauthGrants = grants.data.items.filter(
    (grant) => grant.grantType === AgentGrantType.enum.oauth,
  );

  return (
    <div className="flex flex-col gap-2">
      <ConnectedAppsView
        grants={oauthGrants}
        now={new Date()}
        busy={action.busy}
        onRevoke={(id) =>
          void action.run(() => accountApi.revokeAgentGrant(id))
        }
        onOpenPat={onOpenPat}
      />
      {action.message && (
        <p role="alert" className="text-body-sm text-text-danger">
          {action.message}
        </p>
      )}
    </div>
  );
}
