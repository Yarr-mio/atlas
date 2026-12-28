import {
  AgentScope,
  type CommentThread,
  ErrorCode,
  type IssueDetail,
  type QaCase,
} from '@polaris/schema';
import { hasScope, type McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type { McpToolResult } from '@/mcp/core/mcp-tool.ts';

/**
 * 쓰기 도구는 바뀐 대상을 돌려주는데, 거기에는 다른 사람이 쓴 내용도 들어 있다.
 * read 스코프가 없는 토큰에는 이어서 작업할 때 필요한 번호 · 상태 · 버전만 준다
 */
const canRead = (principal: McpPrincipal) =>
  hasScope(principal, AgentScope.enum.read);

export function issueFor(principal: McpPrincipal, issue: IssueDetail) {
  const { id, number, key, status, version } = issue;
  return canRead(principal) ? issue : { id, number, key, status, version };
}

export function qaCaseFor(principal: McpPrincipal, qaCase: QaCase) {
  const { id, seq, key, status } = qaCase;
  return canRead(principal) ? qaCase : { id, seq, key, status };
}

export function threadFor(principal: McpPrincipal, thread: CommentThread) {
  const { id, documentId, status } = thread;
  return canRead(principal) ? thread : { id, documentId, status };
}

/** 버전 충돌에 함께 실리는 지금 이슈도 같은 규칙으로 줄인다 */
export function issueConflictFor(
  principal: McpPrincipal,
  result: McpToolResult<unknown>,
): McpToolResult<unknown> {
  if (
    result.ok ||
    result.code !== ErrorCode.IssueVersionConflict ||
    !result.details
  ) {
    return result;
  }
  const current = result.details['current'] as IssueDetail;
  return {
    ...result,
    details: { ...result.details, current: issueFor(principal, current) },
  };
}
