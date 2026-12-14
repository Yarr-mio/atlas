import { useQuery } from '@tanstack/react-query';
import { projectApi } from '@/features/project/api';
import { wsKeys } from '@/shared/query/keys';

/** 팀의 프로젝트 목록 (B01 · G02) */
export function useProjects(ws: string) {
  return useQuery({
    queryKey: wsKeys.projects(ws),
    queryFn: async () => (await projectApi.list(ws)).items,
  });
}

export function useProject(ws: string, key: string) {
  return useQuery({
    queryKey: wsKeys.project(ws, key),
    queryFn: () => projectApi.get(ws, key),
  });
}

/** 사이드바 기획 목록 (명세 C-2) */
export function usePlanningDocuments(ws: string, key: string) {
  return useQuery({
    queryKey: wsKeys.planning(ws, key),
    queryFn: async () => (await projectApi.planningDocuments(ws, key)).items,
  });
}
