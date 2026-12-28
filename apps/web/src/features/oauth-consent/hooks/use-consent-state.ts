import { AgentScope, type OAuthConsentContext } from '@polaris/schema';
import { useState } from 'react';
import { sendsAccessOutside } from '@/features/oauth-consent/lib/external-access';

const toggleItem = <T>(list: readonly T[], item: T): T[] =>
  list.includes(item)
    ? list.filter((entry) => entry !== item)
    : [...list, item];

/** 미리 선택해 둘 권한. 외부 서버로 넘어가는 요청이면 읽기만 */
function initialScopes(
  requested: readonly AgentScope[],
  readOnly: boolean,
): AgentScope[] {
  if (requested.length === 0) {
    return [AgentScope.enum.read];
  }
  return readOnly
    ? requested.filter((scope) => scope === AgentScope.enum.read)
    : [...requested];
}

export function useConsentState(context: OAuthConsentContext, busy?: boolean) {
  const [wsSlug, setWsSlug] = useState(context.workspaces[0]?.slug ?? '');
  const outside = sendsAccessOutside(context);
  const [allProjects, setAllProjects] = useState(!outside);
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [scopes, setScopes] = useState<AgentScope[]>(() =>
    initialScopes(context.requestedScopes, outside),
  );
  const canApprove =
    !busy &&
    wsSlug !== '' &&
    scopes.length > 0 &&
    (allProjects || projectIds.length > 0);
  const base = {
    clientId: context.client.clientId,
    redirectUri: context.redirectUri,
    state: context.state,
    codeChallenge: context.codeChallenge,
    resource: context.resource,
  };
  const changeWs = (next: string) => {
    setWsSlug(next);
    setAllProjects(!outside);
    setProjectIds([]);
  };
  const toggleAll = (checked: boolean) => {
    setAllProjects(checked);
    if (checked) {
      setProjectIds([]);
    }
  };
  return {
    wsSlug,
    allProjects,
    projectIds,
    scopes,
    canApprove,
    base,
    changeWs,
    toggleAll,
    toggleProject: (id: string) =>
      setProjectIds((prev) => toggleItem(prev, id)),
    toggleScope: (scope: AgentScope) =>
      setScopes((prev) => toggleItem(prev, scope)),
  };
}
