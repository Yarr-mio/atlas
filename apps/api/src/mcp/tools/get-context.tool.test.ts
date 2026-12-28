import type { Project } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import { InMemoryTokenBucket } from '@/mcp/core/rate-limiter.ts';
import { GetContextTool } from '@/mcp/tools/get-context.tool.ts';
import type { ProjectService } from '@/modules/project/project.service.ts';
import type { AgentGuideService } from '@/modules/workspace/agent-guide.service.ts';

function makePrincipal(overrides: Partial<McpPrincipal> = {}): McpPrincipal {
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
    scopes: new Set(['read', 'propose']),
    projectIds: new Set(),
    ...overrides,
  };
}

const PROJECTS: Project[] = [
  {
    id: 'proj-1',
    key: 'ATLAS',
    name: 'Atlas',
    agentDirectEdit: true,
    agentPlanningWritePolicy: 'direct_all',
    createdAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'proj-2',
    key: 'WEB',
    name: 'Web',
    agentDirectEdit: false,
    agentPlanningWritePolicy: 'propose_edits',
    createdAt: '2026-12-02T00:00:00.000Z',
  },
];

describe('GetContextTool', () => {
  it('read 스코프가 없으면 거절한다', async () => {
    const tool = new GetContextTool(
      { get: vi.fn() } as unknown as AgentGuideService,
      { list: vi.fn() } as unknown as ProjectService,
      new InMemoryTokenBucket(),
    );
    const result = await tool.run(
      makePrincipal({ scopes: new Set(['write']) }),
    );
    expect(result).toEqual({
      ok: false,
      code: 'agent.scope_insufficient',
      message: 'read 스코프가 필요합니다.',
    });
  });

  it('프로젝트 범위 필터링과 유효 정책 교집합을 계산해 반환한다', async () => {
    const tool = new GetContextTool(
      {
        get: vi.fn().mockResolvedValue({
          content: '팀 규칙입니다.',
          updatedBy: '민석',
          updatedAt: '2026-12-10T00:00:00.000Z',
        }),
      } as unknown as AgentGuideService,
      {
        list: vi.fn().mockResolvedValue(PROJECTS),
      } as unknown as ProjectService,
      new InMemoryTokenBucket(),
    );

    const result = await tool.run(
      makePrincipal({
        scopes: new Set(['read', 'propose']),
        projectIds: new Set(['proj-1']),
      }),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.data.agentGuide.content).toBe('팀 규칙입니다.');
    expect(result.data.grant.restrictedToProjects).toBe(true);
    expect(result.data.projects).toEqual([
      {
        id: 'proj-1',
        key: 'ATLAS',
        name: 'Atlas',
        planningWritePolicy: 'direct_all',
        effectivePlanningWritePolicy: 'propose_all',
      },
    ]);
  });

  it('사용량 한도를 넘기면 agent.rate_limited를 반환한다', async () => {
    const tool = new GetContextTool(
      { get: vi.fn() } as unknown as AgentGuideService,
      { list: vi.fn() } as unknown as ProjectService,
      {
        consume: vi
          .fn()
          .mockResolvedValue({ allowed: false, retryAfterMs: 3200 }),
      },
    );

    const result = await tool.run(makePrincipal());
    expect(result).toMatchObject({
      ok: false,
      code: 'agent.rate_limited',
    });
  });
});
