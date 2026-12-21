import { canCreateQa } from '@/features/qa/lib/can-create';
import { useWorkspace } from '@/features/workspace-settings';

/** 지금 팀에서 QA 건을 만들 수 있는지. 역할을 직접 비교하지 않는다 */
export function useCanCreateQa(ws: string): boolean {
  return canCreateQa(useWorkspace(ws).data);
}
