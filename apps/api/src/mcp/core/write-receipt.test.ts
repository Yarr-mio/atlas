import type {
  AgentScope,
  CommentThread,
  IssueDetail,
  QaCase,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import { issueFor, qaCaseFor, threadFor } from '@/mcp/core/write-receipt.ts';

const withScopes = (...scopes: AgentScope[]) =>
  ({ scopes: new Set(scopes) }) as unknown as McpPrincipal;

const ISSUE = {
  id: 'issue-1',
  number: 1,
  key: 'ATLAS-1',
  status: 'todo',
  version: 3,
  title: '남이 쓴 제목',
  bodyMd: '남이 쓴 본문',
} as unknown as IssueDetail;

const QA_CASE = {
  id: 'case-1',
  seq: 2,
  key: 'QA-2',
  status: 'todo',
  name: '남이 쓴 이름',
  refs: ['남이 쓴 참조'],
} as unknown as QaCase;

const THREAD = {
  id: 'thread-1',
  documentId: 'doc-1',
  status: 'open',
  targetLabel: '남이 쓴 항목',
  messages: [{ body: '남이 쓴 댓글' }],
} as unknown as CommentThread;

const CASES = [
  ['이슈', (p: McpPrincipal) => issueFor(p, ISSUE), ISSUE],
  ['QA 건', (p: McpPrincipal) => qaCaseFor(p, QA_CASE), QA_CASE],
  ['댓글 대화', (p: McpPrincipal) => threadFor(p, THREAD), THREAD],
] as const;

describe('쓰기 결과에 담는 내용', () => {
  it.each(CASES)('%s: read가 있으면 전체를 준다', (_name, view, full) => {
    expect(view(withScopes('read', 'issue:write'))).toBe(full);
  });

  it.each(CASES)(
    '%s: read가 없으면 번호와 상태만 준다',
    (_name, view, full) => {
      const receipt = view(withScopes('issue:write', 'qa:write', 'comment'));
      expect(receipt).toMatchObject({ id: full.id, status: full.status });
      expect(JSON.stringify(receipt)).not.toContain('남이 쓴');
    },
  );
});
