import { type TrashKind, TrashItem, TrashList } from '@polaris/schema';
import { apiRequest, NoContent } from '@/shared/api-client';

function trashPath(ws: string, projectKey: string): string {
  return `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}/trash`;
}

export const trashApi = {
  list: (ws: string, projectKey: string) =>
    apiRequest(trashPath(ws, projectKey), TrashList),
  move: (ws: string, projectKey: string, kind: TrashKind, targetId: string) =>
    apiRequest(trashPath(ws, projectKey), TrashItem, {
      method: 'POST',
      body: JSON.stringify({ kind, targetId }),
    }),
  restore: (ws: string, projectKey: string, itemId: string) =>
    apiRequest(`${trashPath(ws, projectKey)}/${itemId}/restore`, NoContent, {
      method: 'POST',
    }),
  purge: (ws: string, projectKey: string, itemId: string) =>
    apiRequest(`${trashPath(ws, projectKey)}/${itemId}`, NoContent, {
      method: 'DELETE',
    }),
};
