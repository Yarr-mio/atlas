import { type Project, VERSION_NOW } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { InMemoryTokenBucket } from '@/mcp/core/rate-limiter.ts';
import { PlanningReadTools } from '@/mcp/tools/planning-read.tools.ts';
import type { DocumentReadService } from '@/modules/document/document-read.service.ts';
import type { ProjectService } from '@/modules/project/project.service.ts';
import type { VersionService } from '@/modules/version/version.service.ts';

const DOC_ID = '00000000-0000-4000-8000-000000000001';
const VER_ID = '00000000-0000-4000-8000-000000000002';

const PROJECT: Project = {
  id: 'proj-1',
  key: 'ATLAS',
  name: 'Atlas',
  agentDirectEdit: true,
  agentPlanningWritePolicy: 'direct_all',
  createdAt: '2026-12-01T00:00:00.000Z',
};

function principal(scopes: string[] = ['read']): McpPrincipal {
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
  const projects = {
    get: vi.fn().mockResolvedValue(PROJECT),
    list: vi.fn().mockResolvedValue([PROJECT]),
  } as unknown as ProjectService;
  return new McpToolGuard(new InMemoryTokenBucket(), projects);
}

describe('PlanningReadTools', () => {
  it('list_documents · list_versions · get_changes_since_version을 위임한다', async () => {
    const listVersions = vi
      .fn()
      .mockResolvedValue({ items: [], canApprove: false });
    const compare = vi.fn().mockResolvedValue({ changes: [] });
    const docRead = {
      listPlanningDocuments: vi.fn().mockResolvedValue([{ id: DOC_ID }]),
      readPlanningDocument: vi.fn(),
    } as unknown as DocumentReadService;
    const versions = {
      list: listVersions,
      compare,
    } as unknown as VersionService;
    const tools = new PlanningReadTools(makeGuard(), docRead, versions);

    const listRes = await tools.runListDocuments(principal(), {
      projectKey: 'ATLAS',
    });
    expect(listRes).toEqual({
      ok: true,
      data: { projectKey: 'ATLAS', items: [{ id: DOC_ID }] },
    });

    await tools.runListVersions(principal(), {
      projectKey: 'ATLAS',
      documentId: DOC_ID,
    });
    expect(listVersions).toHaveBeenCalledTimes(1);

    await tools.runChangesSince(principal(), {
      projectKey: 'ATLAS',
      documentId: DOC_ID,
      fromVersionId: VER_ID,
    });
    expect(compare).toHaveBeenCalledWith(
      'user-1',
      { ws: 'polaris', projectKey: 'ATLAS', documentId: DOC_ID },
      { from: VER_ID, to: VERSION_NOW },
    );
  });

  it('read_document는 긴 본문을 청크로 나누고 nextOffset 안내를 추가한다', async () => {
    const longMd = Array.from({ length: 40 }, () => 'a'.repeat(50)).join('\n');
    const docRead = {
      listPlanningDocuments: vi.fn(),
      readPlanningDocument: vi.fn().mockResolvedValue({
        documentId: DOC_ID,
        projectKey: 'ATLAS',
        kind: 'prd',
        rev: 'rev-1',
        updatedAt: '2026-12-20T00:00:00.000Z',
        anchorCount: 2,
        markdown: longMd,
      }),
    } as unknown as DocumentReadService;
    const tools = new PlanningReadTools(
      makeGuard(),
      docRead,
      {} as VersionService,
    );

    const res = await tools.runReadDocument(principal(), {
      projectKey: 'ATLAS',
      documentId: DOC_ID,
      limit: 1000,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const data = res.data as {
      truncated: boolean;
      nextOffset: number;
      guidance: string[];
    };
    expect(data.truncated).toBe(true);
    expect(data.nextOffset).toBeGreaterThan(0);
    expect(data.guidance.some((g) => g.includes('offset='))).toBe(true);
  });
});
