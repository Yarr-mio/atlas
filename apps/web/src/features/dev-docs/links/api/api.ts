import {
  DevDocBacklinkList,
  DevDocExternalLink,
  DevDocExternalLinkList,
} from '@polaris/schema';
import { projectPath } from '@/features/dev-docs/api/api';
import { apiRequest, NoContent } from '@/shared/api-client';

export interface DocTarget {
  ws: string;
  projectKey: string;
  devDocId: string;
}

function docPath({ ws, projectKey, devDocId }: DocTarget): string {
  return `${projectPath(ws, projectKey)}/dev-docs/${encodeURIComponent(devDocId)}`;
}

/** 오른쪽 패널의 백링크(D-5) · PR · 이슈(D-6) */
export const linksApi = {
  backlinks: (target: DocTarget) =>
    apiRequest(`${docPath(target)}/backlinks`, DevDocBacklinkList),
  externalLinks: (target: DocTarget) =>
    apiRequest(`${docPath(target)}/external-links`, DevDocExternalLinkList),
  addExternalLink: (target: DocTarget, url: string) =>
    apiRequest(`${docPath(target)}/external-links`, DevDocExternalLink, {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),
  removeExternalLink: (target: DocTarget, linkId: string) =>
    apiRequest(
      `${docPath(target)}/external-links/${encodeURIComponent(linkId)}`,
      NoContent,
      { method: 'DELETE' },
    ),
};
