import {
  LinkIncomingList,
  type LinkTargetKind,
  LinkTargetList,
  type LinkTargetRef,
} from '@polaris/schema';
import { apiRequest } from '@/shared/api-client';

function targetsPath(ws: string, projectKey: string): string {
  return `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}/link-targets`;
}

export interface CandidateQuery {
  kind: LinkTargetKind | null;
  q: string;
}

function searchParams({ kind, q }: CandidateQuery): string {
  const params = new URLSearchParams();
  if (kind) {
    params.set('kind', kind);
  }
  if (q.trim() !== '') {
    params.set('q', q.trim());
  }
  const query = params.toString();
  return query === '' ? '' : `?${query}`;
}

export const linkTargetApi = {
  search: (ws: string, projectKey: string, query: CandidateQuery) =>
    apiRequest(
      `${targetsPath(ws, projectKey)}${searchParams(query)}`,
      LinkTargetList,
    ),
  lookup: (ws: string, projectKey: string, items: readonly LinkTargetRef[]) =>
    apiRequest(`${targetsPath(ws, projectKey)}/lookup`, LinkTargetList, {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),
  incoming: (ws: string, projectKey: string, items: readonly LinkTargetRef[]) =>
    apiRequest(`${targetsPath(ws, projectKey)}/incoming`, LinkIncomingList, {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),
};
