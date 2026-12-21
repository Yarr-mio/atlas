/** 승인하는 사람: 요청한 사용자와 그 팀 */
export interface Approver {
  workspaceId: string;
  userId: string;
}

/** 승인 대상 버전의 프로젝트: 팀과 기획 문서 승인자 목록 */
export interface ApprovalScope {
  workspaceId: string;
  approverIds: readonly string[];
}

/**
 * `version.approve`(승인 · 승인 취소, 테넌시 권한 표 · B-2): 역할이 아니라 프로젝트의 기획 문서 승인자 목록 여부.
 * 역할 표(ROLE_ACTIONS)에는 없다. 에이전트 토큰은 이 판정까지 오지 않는다(세션만 받음)
 */
export function canApprove(actor: Approver, scope: ApprovalScope): boolean {
  return (
    actor.workspaceId === scope.workspaceId &&
    scope.approverIds.includes(actor.userId)
  );
}
