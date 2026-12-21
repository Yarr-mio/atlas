import { can } from '@polaris/policy';
import type { WorkspaceSummary } from '@polaris/schema';

const QA_CREATE = 'qa.create';

/** 팀 역할이 QA 건을 만들 수 있으면 true. 팀이 아직 없으면 숨긴다 */
export function canCreateQa(workspace: WorkspaceSummary | undefined): boolean {
  if (workspace === undefined) {
    return false;
  }
  return can({ workspaceId: workspace.id, role: workspace.role }, QA_CREATE, {
    workspaceId: workspace.id,
  });
}
