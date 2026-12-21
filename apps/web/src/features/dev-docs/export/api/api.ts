import { DevDocExport, type MarkdownVariant } from '@polaris/schema';
import { projectPath } from '@/features/dev-docs/api/api';
import { apiRequest } from '@/shared/api-client';

/** Markdown 내보내기(D-11): frontmatter를 붙인 본문 하나 */
export const exportApi = {
  markdown: (
    ws: string,
    projectKey: string,
    devDocId: string,
    variant: MarkdownVariant,
  ) =>
    apiRequest(
      `${projectPath(ws, projectKey)}/dev-docs/${encodeURIComponent(devDocId)}/export?variant=${variant}`,
      DevDocExport,
    ),
};
