import { useQuery } from '@tanstack/react-query';
import { accountApi } from '@/features/account-settings/api/api';
import { meKeys, wsKeys } from '@/shared/query/keys';
import { meQuery } from '@/shared/query/me-query';

/** 계정 설정은 열 때마다 /me를 다시 받는다(앱 틀은 캐시를 믿는다) */
const REFETCH_ON_OPEN = 0;

export function useMe() {
  return useQuery({ ...meQuery, staleTime: REFETCH_ON_OPEN });
}

export function useIdentities() {
  return useQuery({
    queryKey: meKeys.identities,
    queryFn: accountApi.identities,
  });
}

export function useDeviceSessions() {
  return useQuery({ queryKey: meKeys.sessions, queryFn: accountApi.sessions });
}

export function useMyAgentGrants() {
  return useQuery({
    queryKey: meKeys.agentGrants,
    queryFn: accountApi.agentGrants,
  });
}

export function useMyWorkspaces() {
  return useQuery({
    queryKey: meKeys.workspaces,
    queryFn: accountApi.workspaces,
  });
}

export function useWorkspaceProjects(ws: string | null) {
  return useQuery({
    queryKey: ws ? wsKeys.projects(ws) : ['ws-projects-none'],
    queryFn: () => accountApi.workspaceProjects(ws ?? ''),
    enabled: ws !== null && ws.length > 0,
  });
}
