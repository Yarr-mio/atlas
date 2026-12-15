import { useQuery } from '@tanstack/react-query';
import { workspaceApi } from '@/features/workspace-settings/api/api';
import { wsKeys } from '@/shared/query/keys';

/** 팀 요약(이름 · 내 역할) */
export function useWorkspace(ws: string) {
  return useQuery({
    queryKey: wsKeys.detail(ws),
    queryFn: () => workspaceApi.get(ws),
  });
}

export function useMembers(ws: string) {
  return useQuery({
    queryKey: wsKeys.members(ws),
    queryFn: () => workspaceApi.members(ws),
  });
}

export function useInvites(ws: string) {
  return useQuery({
    queryKey: wsKeys.invites(ws),
    queryFn: () => workspaceApi.invites(ws),
  });
}

export function useAgentGuide(ws: string) {
  return useQuery({
    queryKey: wsKeys.agentGuide(ws),
    queryFn: () => workspaceApi.agentGuide(ws),
  });
}
