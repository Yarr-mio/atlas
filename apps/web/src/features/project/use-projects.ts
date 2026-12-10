import type { PlanningDocument, Project } from '@polaris/schema';
import { useCallback } from 'react';
import { projectApi } from '@/features/project/api';
import { type Resource, useResource } from '@/shared/use-resource';

/** 팀의 프로젝트 목록 (B01 · G02) */
export function useProjects(ws: string): Resource<Project[]> {
  const load = useCallback(async () => (await projectApi.list(ws)).items, [ws]);
  return useResource(load);
}

export function useProject(ws: string, key: string): Resource<Project> {
  const load = useCallback(() => projectApi.get(ws, key), [ws, key]);
  return useResource(load);
}

/** 사이드바 기획 목록 (명세 C-2) */
export function usePlanningDocuments(
  ws: string,
  key: string,
): Resource<PlanningDocument[]> {
  const load = useCallback(
    async () => (await projectApi.planningDocuments(ws, key)).items,
    [ws, key],
  );
  return useResource(load);
}
