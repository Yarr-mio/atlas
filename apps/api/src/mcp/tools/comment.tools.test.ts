import { IssueTimelineEntryType, type Project } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { InMemoryTokenBucket } from '@/mcp/core/rate-limiter.ts';
import { CommentTools } from '@/mcp/tools/comment.tools.ts';
import type { CommentService } from '@/modules/comment/comment.service.ts';
import type { IssueCommentService } from '@/modules/comment/issue-comment.service.ts';
import type { IssueTimelineService } from '@/modules/issue/issue-timeline.ts';
import type { ProjectService } from '@/modules/project/project.service.ts';

const DOC_ID = '00000000-0000-4000-8000-000000000001';
const THREAD_ID = '00000000-0000-4000-8000-000000000002';
const PROJECT: Project = {
  id: 'proj-1',
  key: 'ATLAS',
  name: 'Atlas',
  agentDirectEdit: true,
  agentPlanningWritePolicy: 'direct_all',
  createdAt: '2026-12-01T00:00:00.000Z',
};

function principal(scopes: string[]): McpPrincipal {
  return {
    actor: {
      workspaceId: 'ws-1',
      slug: 'polaris',
      name: 'Polaris',
      userId: 'user-1',
      role: 'member',
    },
    userName: '효찬',
    userEmail: 'test@example.com',
    grantId: 'grant-1',
    connectionId: 'grant-1',
    grantType: 'pat',
    clientName: 'PAT',
    scopes: new Set(scopes) as McpPrincipal['scopes'],
    projectIds: new Set(),
  };
}

function makeGuard() {
  return new McpToolGuard(new InMemoryTokenBucket(), {
    get: vi.fn().mockResolvedValue(PROJECT),
    list: vi.fn().mockResolvedValue([PROJECT]),
  } as unknown as ProjectService);
}

describe('CommentTools', () => {
  it('이슈 댓글 목록 조회는 타임라인에서 comment 항목만 필터링한다', async () => {
    const tools = new CommentTools(
      makeGuard(),
      {} as CommentService,
      {} as IssueCommentService,
      {
        list: vi.fn().mockResolvedValue({
          items: [
            { id: 'c-1', type: IssueTimelineEntryType.Comment },
            { id: 's-1', type: IssueTimelineEntryType.StatusUpdate },
          ],
        }),
      } as unknown as IssueTimelineService,
    );

    const res = await tools.runListComments(principal(['read']), {
      projectKey: 'ATLAS',
      targetType: 'issue',
      issueNumber: 1,
    });
    expect(res).toEqual({
      ok: true,
      data: {
        items: [{ id: 'c-1', type: IssueTimelineEntryType.Comment }],
      },
    });
  });

  it('comment 스코프를 요구하고 threadId가 있으면 문서 답글로 처리한다', async () => {
    const reply = vi.fn().mockResolvedValue({ id: THREAD_ID });
    const createIssue = vi.fn().mockResolvedValue({ id: 'ic-1' });
    const tools = new CommentTools(
      makeGuard(),
      { reply, create: vi.fn() } as unknown as CommentService,
      { create: createIssue } as unknown as IssueCommentService,
      {} as IssueTimelineService,
    );

    const denied = await tools.runCreateComment(principal(['read']), {
      projectKey: 'ATLAS',
      targetType: 'issue',
      issueNumber: 1,
      body: '댓글',
    });
    expect(denied).toMatchObject({
      ok: false,
      code: 'agent.scope_insufficient',
    });

    const replied = await tools.runCreateComment(principal(['comment']), {
      projectKey: 'ATLAS',
      targetType: 'document',
      documentId: DOC_ID,
      threadId: THREAD_ID,
      body: '답글',
    });
    expect(replied).toEqual({ ok: true, data: { id: THREAD_ID } });
    expect(reply).toHaveBeenCalledTimes(1);

    const issueRes = await tools.runCreateComment(principal(['comment']), {
      projectKey: 'ATLAS',
      targetType: 'issue',
      issueNumber: 3,
      body: '이슈 댓글',
    });
    expect(issueRes).toEqual({ ok: true, data: { id: 'ic-1' } });
    expect(createIssue).toHaveBeenCalledTimes(1);
  });

  it('read가 없으면 문서 답글 응답에 다른 사람의 댓글을 싣지 않는다', async () => {
    const thread = {
      id: THREAD_ID,
      documentId: DOC_ID,
      status: 'open',
      messages: [{ body: '남이 쓴 댓글' }],
    };
    const tools = new CommentTools(
      makeGuard(),
      {
        reply: vi.fn().mockResolvedValue(thread),
        create: vi.fn().mockResolvedValue(thread),
      } as unknown as CommentService,
      {} as IssueCommentService,
      {} as IssueTimelineService,
    );
    const input = {
      projectKey: 'ATLAS',
      targetType: 'document',
      documentId: DOC_ID,
      threadId: THREAD_ID,
      body: '답글',
    };

    const receipt = await tools.runCreateComment(principal(['comment']), input);
    expect(receipt).toEqual({
      ok: true,
      data: { id: THREAD_ID, documentId: DOC_ID, status: 'open' },
    });
    const full = await tools.runCreateComment(
      principal(['read', 'comment']),
      input,
    );
    expect(full).toEqual({ ok: true, data: thread });
  });
});
