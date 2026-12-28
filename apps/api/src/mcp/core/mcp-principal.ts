import type { AgentGrantType, AgentScope } from '@polaris/schema';
import type { WorkspaceActor } from '@/modules/workspace/workspace-access.service.ts';

/** Bearer 토큰 인증으로 확정한 MCP 요청 주체 */
export interface McpPrincipal {
  actor: WorkspaceActor;
  userName: string;
  userEmail: string;
  /** 지금 토큰의 행. 리프레시하면 바뀐다. 이력 · 작성자 기록에 쓴다 */
  grantId: string;
  /** 앱 연결 하나. 리프레시로 토큰이 바뀌어도 같다. 사용량 한도는 이 값으로 센다 */
  connectionId: string;
  grantType: AgentGrantType;
  clientName: string | null;
  scopes: ReadonlySet<AgentScope>;
  /** 비어 있으면 팀 전체 프로젝트 허용 */
  projectIds: ReadonlySet<string>;
}

export function hasScope(
  principal: McpPrincipal,
  required: AgentScope,
): boolean {
  return principal.scopes.has(required);
}

export function canAccessProject(
  principal: McpPrincipal,
  projectId: string,
): boolean {
  if (principal.projectIds.size === 0) {
    return true;
  }
  return principal.projectIds.has(projectId);
}
