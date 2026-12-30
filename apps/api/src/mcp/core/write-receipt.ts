import {
  AgentScope,
  type CommentThread,
  ErrorCode,
  type IssueDetail,
  type PlanningAgentEditResult,
  type QaBugReport,
  type QaCase,
  type StatusUpdateItem,
  StatusUpdateLinkKind,
} from '@polaris/schema';
import { hasScope, type McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type { McpToolResult } from '@/mcp/core/mcp-tool.ts';
import type { DevDocSectionSummary } from '@/modules/dev-doc/markdown-section-lock.ts';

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

/** 초안에 연결한 항목의 이름은 서버가 찾아 붙인 다른 사람의 글이다 */
export function qaBugFor(principal: McpPrincipal, report: QaBugReport) {
  const { id, seq, key, status } = report;
  return canRead(principal) ? report : { id, seq, key, status };
}

export function threadFor(principal: McpPrincipal, thread: CommentThread) {
  const { id, documentId, status } = thread;
  return canRead(principal) ? thread : { id, documentId, status };
}

/** 변경 요약에는 고치기 전 글이 들어 있다 */
export function planningEditFor(
  principal: McpPrincipal,
  result: PlanningAgentEditResult,
) {
  if (canRead(principal) || !result.proposal) {
    return result;
  }
  const { id, status, opsCount, notice } = result.proposal;
  return { ...result, proposal: { id, status, opsCount, notice } };
}

/**
 * 방금 쓴 절(sectionHash가 있는 절)의 위치와 잠금 값만 준다.
 * 일부만 고친 절에는 원래 있던 글이 남아 있어, 방금 쓴 절의 제목도 다른 사람의 글일 수 있다
 */
export function devDocEditFor<T extends { sections: DevDocSectionSummary[] }>(
  principal: McpPrincipal,
  result: T,
) {
  if (canRead(principal)) {
    return result;
  }
  const sections = result.sections
    .filter(({ sectionHash }) => sectionHash !== undefined)
    .map(({ index, offset, sectionHash }) => ({ index, offset, sectionHash }));
  return { ...result, sections };
}

/** 기록은 방금 쓴 글이고, 관련 문서의 이름만 다른 사람이 쓴 글이다 */
export function statusUpdateFor(
  principal: McpPrincipal,
  update: StatusUpdateItem,
) {
  if (canRead(principal)) {
    return update;
  }
  const links = update.links.map((link) =>
    link.kind === StatusUpdateLinkKind.DevDoc
      ? { kind: link.kind, devDocId: link.devDocId }
      : link,
  );
  return { ...update, links };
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
