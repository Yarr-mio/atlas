import { can } from '@polaris/policy';
import { useWorkspace } from '@/features/workspace-settings';

/** 지금 팀에서 QA를 편집할 수 있는지, 역할을 직접 비교하지 않음 */
export function useCanEditQa(ws: string): boolean {
  const workspace = useWorkspace(ws).data;
  if (workspace === undefined) {
    return false;
  }
  return can({ workspaceId: workspace.id, role: workspace.role }, 'qa.edit', {
    workspaceId: workspace.id,
  });
}
