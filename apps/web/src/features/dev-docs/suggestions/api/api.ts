import { PlanningSuggestionList } from '@polaris/schema';
import { projectPath } from '@/features/dev-docs/api/api';
import { apiRequest } from '@/shared/api-client';

/** 새 문서에 이을 기획 후보(D-17). folder는 `branchId=…` 또는 `branchName=…[&repositoryId=…]` */
export function readPlanningSuggestions(
  ws: string,
  projectKey: string,
  { folder, title }: { folder: string; title: string },
): Promise<PlanningSuggestionList> {
  const search = new URLSearchParams(folder);
  search.set('title', title);
  return apiRequest(
    `${projectPath(ws, projectKey)}/dev-links/suggestions?${search.toString()}`,
    PlanningSuggestionList,
  );
}
