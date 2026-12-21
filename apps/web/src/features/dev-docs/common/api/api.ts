import { type CreateCommonDevDocInput, DevDocHead } from '@polaris/schema';
import { apiRequest } from '@/shared/api-client';

export const commonDevDocApi = {
  create: (ws: string, projectKey: string, input: CreateCommonDevDocInput) =>
    apiRequest(
      `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}/dev-docs/common`,
      DevDocHead,
      { method: 'POST', body: JSON.stringify(input) },
    ),
};
