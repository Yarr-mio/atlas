import { skipToken, useQuery } from '@tanstack/react-query';
import { projectApi } from '@/features/project/api/api';
import { ApiError, HttpStatus } from '@/shared/api-client';
import { wsKeys } from '@/shared/query/keys';

/** 팀의 프로젝트 목록 (B01 · G02). 팀이 없으면 읽지 않는다 */
export function useProjects(ws: string | undefined) {
  return useQuery({
    queryKey: wsKeys.projects(ws ?? ''),
    queryFn:
      ws === undefined
        ? skipToken
        : async () => (await projectApi.list(ws)).items,
  });
}

export function useProject(ws: string, key: string) {
  return useQuery({
    queryKey: wsKeys.project(ws, key),
    queryFn: () => projectApi.get(ws, key),
  });
}

/** 기획 문서 승인자(F08 · CD-31) */
export function usePlanningApprovers(ws: string, key: string) {
  return useQuery({
    queryKey: wsKeys.approvers(ws, key),
    queryFn: async () => (await projectApi.approvers(ws, key)).items,
  });
}

/** 사이드바 기획 목록 (명세 C-2) */
export function usePlanningDocuments(ws: string, key: string) {
  return useQuery({
    queryKey: wsKeys.planning(ws, key),
    queryFn: async () => (await projectApi.planningDocuments(ws, key)).items,
  });
}

export interface PlanningDocumentLookup {
  documentId: string | undefined;
  /** 다른 팀 · 지운 · 없는 프로젝트(404)이거나 그 종류의 문서가 없다(I05) */
  unviewable: boolean;
}

/** 기획 문서 종류 → 문서 id */
export function usePlanningDocument(
  ws: string,
  key: string,
  kind: string,
): PlanningDocumentLookup {
  const { data, error } = usePlanningDocuments(ws, key);
  const documentId = data?.find((document) => document.kind === kind)?.id;
  const notFound =
    error instanceof ApiError && error.status === HttpStatus.NotFound;
  return {
    documentId,
    unviewable: notFound || (data !== undefined && !documentId),
  };
}
