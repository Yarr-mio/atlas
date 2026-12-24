import type { AgentScope, OAuthConsentContext } from '@polaris/schema';
import { useState } from 'react';

const toggleItem = <T>(list: readonly T[], item: T): T[] =>
  list.includes(item)
    ? list.filter((entry) => entry !== item)
    : [...list, item];

export function useConsentState(context: OAuthConsentContext, busy?: boolean) {
  const [wsSlug, setWsSlug] = useState(context.workspaces[0]?.slug ?? '');
  const [allProjects, setAllProjects] = useState(true);
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [scopes, setScopes] = useState<AgentScope[]>(() =>
    context.requestedScopes.length > 0 ? context.requestedScopes : ['read'],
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
    setAllProjects(true);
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
