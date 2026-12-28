import type { Project } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { InMemoryTokenBucket } from '@/mcp/core/rate-limiter.ts';
import { IssueWriteTools } from '@/mcp/tools/issue-write.tools.ts';
import type { IssueProgressService } from '@/modules/issue/issue-progress.service.ts';
import type { IssueService } from '@/modules/issue/issue.service.ts';
import type { ProjectService } from '@/modules/project/project.service.ts';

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

describe('IssueWriteTools', () => {
  it('issue:write 스코프가 없으면 거절한다', async () => {
    const tools = new IssueWriteTools(
      makeGuard(),
      {} as IssueService,
      {} as IssueProgressService,
    );
    const res = await tools.runCreateIssue(principal(['read']), {
      projectKey: 'ATLAS',
      title: '새 이슈',
    });
    expect(res).toMatchObject({ ok: false, code: 'agent.scope_insufficient' });
  });

  it('post_status_update는 viaGrantId를 전달하고 타인 점유 시 warnings를 붙인다', async () => {
    const post = vi.fn().mockResolvedValue({
      update: { id: 'u-1', links: [] },
      issue: { key: 'ATLAS-1' },
      otherClaim: { userId: 'u-2', name: '민석' },
    });
    const tools = new IssueWriteTools(
      makeGuard(),
      {
        create: vi.fn().mockResolvedValue({ key: 'ATLAS-1' }),
        update: vi.fn().mockResolvedValue({ key: 'ATLAS-1', version: 2 }),
      } as unknown as IssueService,
      { post } as unknown as IssueProgressService,
    );

    const res = await tools.runPostStatus(principal(['issue:write']), {
      projectKey: 'ATLAS',
      number: 1,
      kind: 'start',
      summary: '작업 시작',
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(post).toHaveBeenCalledWith(
      'user-1',
      { ws: 'polaris', projectKey: 'ATLAS', number: 1 },
      expect.objectContaining({ kind: 'start', summary: '작업 시작' }),
      { viaGrantId: 'grant-1' },
    );
    expect((res.data as { warnings: string[] }).warnings[0]).toContain('민석');
  });
});
