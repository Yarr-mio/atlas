import { AgentGrantType } from '@polaris/schema';
import { accountApi } from '@/features/account-settings/api/api';
import { useMyAgentGrants } from '@/features/account-settings/api/queries';
import { ConnectedAppsView } from '@/features/account-settings/components/ConnectedAppsView';
import { McpConnectGuideCard } from '@/features/account-settings/components/McpConnectGuideCard';
import { meKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';
import { useAction } from '@/shared/use-action';
import { LoadFailed } from '@/ui';

export interface ConnectedAppsSectionProps {
  onOpenPat?: () => void;
}

/** 연결된 앱 탭: 가이드는 항상 보이고, OAuth 2.1 목록은 따로 로딩 · 실패를 표시한다 */
export function ConnectedAppsSection({ onOpenPat }: ConnectedAppsSectionProps) {
  const grants = useMyAgentGrants();
  const invalidate = useInvalidate();
  const action = useAction(() => invalidate(meKeys.agentGrants));

  const oauthGrants = grants.data?.items.filter(
    (grant) => grant.grantType === AgentGrantType.enum.oauth,
  );

  return (
    <div className="flex flex-col gap-5">
      <McpConnectGuideCard onOpenPat={onOpenPat} />
      {grants.isError ? (
        <LoadFailed
          message="연결된 앱 목록을 불러오지 못했습니다."
          onRetry={() => void grants.refetch()}
        />
      ) : oauthGrants ? (
        <div className="flex flex-col gap-2">
          <ConnectedAppsView
            grants={oauthGrants}
            now={new Date()}
            busy={action.busy}
            onRevoke={(id) =>
              void action.run(() => accountApi.revokeAgentGrant(id))
            }
          />
          {action.message && (
            <p role="alert" className="text-body-sm text-text-danger">
              {action.message}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
