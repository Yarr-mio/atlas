import { useShellData } from '@/features/app-shell/api/shell-data';
import { useRouteScope } from '@/features/app-shell/lib/shell-scope';

/**
 * 속한 팀이 하나도 없는 사람(내보내짐 · 탈퇴 직후)이 프로젝트 주소를 열었는지.
 * 이때 볼 수 있는 문서는 없으므로 앱 틀 없이 I05만 그린다(#79)
 */
export function useTeamlessProjectRoute(): boolean {
  const { workspaces } = useShellData();
  const { project } = useRouteScope();
  return workspaces.length === 0 && project !== undefined;
}
