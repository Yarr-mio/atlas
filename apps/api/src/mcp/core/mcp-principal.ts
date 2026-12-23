import type { AgentGrantType, AgentScope } from '@polaris/schema';
import type { WorkspaceActor } from '@/modules/workspace/workspace-access.service.ts';

/** Bearer 토큰 인증으로 확정한 MCP 요청 주체 */
export interface McpPrincipal {
  actor: WorkspaceActor;
  userName: string;
  userEmail: string;
  grantId: string;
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
