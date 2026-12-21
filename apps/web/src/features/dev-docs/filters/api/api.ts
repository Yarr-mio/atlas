import { DevDocFilter } from '@polaris/schema';
import { projectPath } from '@/features/dev-docs/api/api';
import { apiRequest } from '@/shared/api-client';

function filterPath(ws: string, projectKey: string): string {
  return `${projectPath(ws, projectKey)}/dev-doc-filter`;
}

/** 트리 필터 기억(사용자 · 프로젝트별, D-8) */
export const devDocFilterApi = {
  get: (ws: string, projectKey: string) =>
    apiRequest(filterPath(ws, projectKey), DevDocFilter),
  put: (ws: string, projectKey: string, filter: DevDocFilter) =>
    apiRequest(filterPath(ws, projectKey), DevDocFilter, {
      method: 'PUT',
      body: JSON.stringify(filter),
    }),
};
