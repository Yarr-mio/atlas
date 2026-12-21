import { DevBranch, type DevBranchStatus } from '@polaris/schema';
import { projectPath } from '@/features/dev-docs/api/api';
import { apiRequest, NoContent } from '@/shared/api-client';

function branchPath(ws: string, projectKey: string, branchId: string): string {
  return `${projectPath(ws, projectKey)}/dev-branches/${encodeURIComponent(branchId)}`;
}

function assigneePath(
  ws: string,
  projectKey: string,
  branchId: string,
  userId: string,
): string {
  return `${branchPath(ws, projectKey, branchId)}/assignees/${encodeURIComponent(userId)}`;
}

/** 브랜치 폴더 보관 · 담당(D08) */
export const branchMenuApi = {
  setStatus: (
    ws: string,
    projectKey: string,
    branchId: string,
    status: DevBranchStatus,
  ) =>
    apiRequest(branchPath(ws, projectKey, branchId), DevBranch, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  addAssignee: (
    ws: string,
    projectKey: string,
    branchId: string,
    userId: string,
  ) =>
    apiRequest(assigneePath(ws, projectKey, branchId, userId), NoContent, {
      method: 'PUT',
    }),
  removeAssignee: (
    ws: string,
    projectKey: string,
    branchId: string,
    userId: string,
  ) =>
    apiRequest(assigneePath(ws, projectKey, branchId, userId), NoContent, {
      method: 'DELETE',
    }),
};
