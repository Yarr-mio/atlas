import type { Project } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { InMemoryTokenBucket } from '@/mcp/core/rate-limiter.ts';
import { IssueDetailTool } from '@/mcp/tools/issue-detail.tool.ts';
import type { IssueLinkService } from '@/modules/issue/issue-link.service.ts';
import type { IssueTimelineService } from '@/modules/issue/issue-timeline.ts';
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

function principal(): McpPrincipal {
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
    scopes: new Set(['read']),
    projectIds: new Set(),
  };
}

describe('IssueDetailTool', () => {
  it('issueKey 파싱 후 상세 · 링크 · 타임라인을 함께 반환한다', async () => {
    const guard = new McpToolGuard(new InMemoryTokenBucket(), {
      get: vi.fn().mockResolvedValue(PROJECT),
      list: vi.fn().mockResolvedValue([PROJECT]),
    } as unknown as ProjectService);
    const tool = new IssueDetailTool(
      guard,
      {
        get: vi.fn().mockResolvedValue({ key: 'ATLAS-12' }),
      } as unknown as IssueService,
      {
        list: vi.fn().mockResolvedValue({ items: [] }),
      } as unknown as IssueLinkService,
      {
        list: vi.fn().mockResolvedValue({ items: [] }),
      } as unknown as IssueTimelineService,
    );

    const invalid = await tool.run(principal(), { issueKey: 'bad-key' });
    expect(invalid).toMatchObject({ ok: false, code: 'agent.invalid_input' });

    const ok = await tool.run(principal(), { issueKey: 'ATLAS-12' });
    expect(ok).toEqual({
      ok: true,
      data: { issue: { key: 'ATLAS-12' }, links: [], timeline: [] },
    });
  });
});
