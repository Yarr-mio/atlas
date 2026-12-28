import type { Project } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { InMemoryTokenBucket } from '@/mcp/core/rate-limiter.ts';
import { IssueReadTools } from '@/mcp/tools/issue-read.tools.ts';
import type { IssueQueryService } from '@/modules/issue/issue-query.service.ts';
import type { IssueTeamService } from '@/modules/issue/issue-team.service.ts';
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

describe('IssueReadTools', () => {
  it('list_issues와 get_team_status를 도메인 서비스에 위임한다', async () => {
    const list = vi.fn().mockResolvedValue({ items: [], nextCursor: null });
    const queries = { list } as unknown as IssueQueryService;
    const team = {
      status: vi.fn().mockResolvedValue({ members: [], unassigned: [] }),
    } as unknown as IssueTeamService;
    const guard = new McpToolGuard(new InMemoryTokenBucket(), {
      get: vi.fn().mockResolvedValue(PROJECT),
      list: vi.fn().mockResolvedValue([PROJECT]),
    } as unknown as ProjectService);
    const tools = new IssueReadTools(guard, queries, team);

    const listRes = await tools.runListIssues(principal(), {
      projectKey: 'ATLAS',
      status: ['in_progress'],
    });
    expect(listRes).toEqual({
      ok: true,
      data: { items: [], nextCursor: null },
    });
    expect(list).toHaveBeenCalledTimes(1);

    const statusRes = await tools.runTeamStatus(principal(), {
      projectKey: 'ATLAS',
    });
    expect(statusRes).toEqual({
      ok: true,
      data: { members: [], unassigned: [] },
    });
  });
});
