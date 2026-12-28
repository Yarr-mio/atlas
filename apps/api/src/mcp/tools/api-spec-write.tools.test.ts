import type { Project } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { InMemoryTokenBucket } from '@/mcp/core/rate-limiter.ts';
import { ApiSpecWriteTools } from '@/mcp/tools/api-spec-write.tools.ts';
import type { DevDocAgentWriteService } from '@/modules/dev-doc/dev-doc-agent-write.service.ts';
import type { DocumentRevertService } from '@/modules/document/document-revert.service.ts';
import type { ProjectService } from '@/modules/project/project.service.ts';

const CHANGE_ID = '00000000-0000-4000-8000-000000000099';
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

describe('ApiSpecWriteTools', () => {
  it('upsert_endpoint · upsert_schema · revert_change에 viaGrantId를 전달한다', async () => {
    const upsertEndpoint = vi.fn().mockResolvedValue({ mode: 'created' });
    const upsertSchema = vi.fn().mockResolvedValue({ mode: 'created' });
    const revertChange = vi.fn().mockResolvedValue({ changeId: CHANGE_ID });
    const tools = new ApiSpecWriteTools(
      makeGuard(),
      { upsertEndpoint, upsertSchema } as unknown as DevDocAgentWriteService,
      { revertChange } as unknown as DocumentRevertService,
    );

    const denied = await tools.runUpsertEndpoint(principal(['read']), {
      projectKey: 'ATLAS',
      method: 'get',
      path: '/health',
    });
    expect(denied).toMatchObject({
      ok: false,
      code: 'agent.scope_insufficient',
    });

    await tools.runUpsertEndpoint(principal(['write']), {
      projectKey: 'ATLAS',
      method: 'get',
      path: '/health',
    });
    expect(upsertEndpoint).toHaveBeenCalledWith(
      'user-1',
      { ws: 'polaris', projectKey: 'ATLAS' },
      { method: 'get', path: '/health' },
      'grant-1',
    );

    await tools.runUpsertSchema(principal(['write']), {
      projectKey: 'ATLAS',
      name: 'HealthStatus',
    });
    expect(upsertSchema).toHaveBeenCalledWith(
      'user-1',
      { ws: 'polaris', projectKey: 'ATLAS' },
      { name: 'HealthStatus' },
      'grant-1',
    );

    await tools.runRevertChange(principal(['write']), {
      projectKey: 'ATLAS',
      changeId: CHANGE_ID,
    });
    expect(revertChange).toHaveBeenCalledWith(
      'user-1',
      { ws: 'polaris', projectKey: 'ATLAS', changeId: CHANGE_ID },
      { viaGrantId: 'grant-1' },
    );
  });
});
