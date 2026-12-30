import type {
  AgentScope,
  CommentThread,
  IssueDetail,
  PlanningAgentEditResult,
  QaBugReport,
  QaCase,
  StatusUpdateItem,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import {
  devDocEditFor,
  issueFor,
  planningEditFor,
  qaBugFor,
  qaCaseFor,
  statusUpdateFor,
  threadFor,
} from '@/mcp/core/write-receipt.ts';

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

const QA_BUG = {
  id: 'bug-1',
  seq: 3,
  key: 'BUG-3',
  status: 'drafting',
  title: '방금 쓴 제목',
  links: [{ kind: 'dev_doc', title: '남이 쓴 문서 이름' }],
} as unknown as QaBugReport;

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
  ['QA 버그 초안', (p: McpPrincipal) => qaBugFor(p, QA_BUG), QA_BUG],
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

const PLANNING_EDIT = {
  documentId: 'doc-1',
  kind: 'prd',
  policy: 'propose_all',
  applied: null,
  proposal: {
    id: 'proposal-1',
    status: 'open',
    opsCount: 1,
    changes: [{ label: 'PRD 표 행 수정', before: '남이 쓴 행' }],
    notice: '수락 전까지 문서에 없습니다.',
  },
} as unknown as PlanningAgentEditResult;

const DEV_DOC_EDIT = {
  devDocId: 'dev-1',
  rev: 'rev-2',
  sections: [
    { index: 0, title: '남이 쓴 절', heading: true, offset: 0 },
    {
      index: 1,
      title: '방금 쓴 절',
      heading: true,
      offset: 10,
      sectionHash: 'hash-1',
    },
  ],
};

const STATUS_UPDATE = {
  id: 'update-1',
  summary: '방금 쓴 요약',
  links: [
    { kind: 'dev_doc', devDocId: 'dev-1', title: '남이 쓴 문서 이름' },
    { kind: 'text', text: '방금 쓴 글' },
  ],
} as unknown as StatusUpdateItem;

describe('쓰기 결과에 딸린 다른 사람의 글', () => {
  const reader = withScopes('read', 'write', 'issue:write');
  const writer = withScopes('write', 'propose', 'issue:write');

  it('read가 있으면 전체를 준다', () => {
    expect(planningEditFor(reader, PLANNING_EDIT)).toBe(PLANNING_EDIT);
    expect(devDocEditFor(reader, DEV_DOC_EDIT)).toBe(DEV_DOC_EDIT);
    expect(statusUpdateFor(reader, STATUS_UPDATE)).toBe(STATUS_UPDATE);
  });

  it('기획 문서: 고치기 전 글이 든 변경 요약을 빼고 제안 번호와 상태는 준다', () => {
    expect(planningEditFor(writer, PLANNING_EDIT)).toEqual({
      ...PLANNING_EDIT,
      proposal: {
        id: 'proposal-1',
        status: 'open',
        opsCount: 1,
        notice: '수락 전까지 문서에 없습니다.',
      },
    });
    const applied = { ...PLANNING_EDIT, proposal: null };
    expect(planningEditFor(writer, applied)).toEqual(applied);
  });

  it('개발 문서: 방금 쓴 절의 위치와 잠금 값만 준다', () => {
    expect(devDocEditFor(writer, DEV_DOC_EDIT)).toEqual({
      ...DEV_DOC_EDIT,
      sections: [{ index: 1, offset: 10, sectionHash: 'hash-1' }],
    });
  });

  it('진행 기록: 관련 문서의 이름을 뺀다', () => {
    expect(statusUpdateFor(writer, STATUS_UPDATE)).toEqual({
      ...STATUS_UPDATE,
      links: [
        { kind: 'dev_doc', devDocId: 'dev-1' },
        { kind: 'text', text: '방금 쓴 글' },
      ],
    });
  });
});
