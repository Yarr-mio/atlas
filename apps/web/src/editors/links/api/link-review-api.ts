import { type LinkReviewAcknowledge, LinkReviewList } from '@polaris/schema';
import { apiRequest, NoContent } from '@/shared/api-client';

function reviewsPath(ws: string, projectKey: string): string {
  return `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}/link-reviews`;
}

/** "바뀜" 배지(TR-7 ②) 묻기 · `확인함` */
export const linkReviewApi = {
  list: (ws: string, projectKey: string, documentId: string) =>
    apiRequest(
      `${reviewsPath(ws, projectKey)}?documentId=${encodeURIComponent(documentId)}`,
      LinkReviewList,
    ),
  acknowledge: (ws: string, projectKey: string, input: LinkReviewAcknowledge) =>
    apiRequest(`${reviewsPath(ws, projectKey)}/acknowledge`, NoContent, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
