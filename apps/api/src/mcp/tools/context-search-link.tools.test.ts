import type { Project, SearchHit } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { InMemoryTokenBucket } from '@/mcp/core/rate-limiter.ts';
import { ContextSearchLinkTools } from '@/mcp/tools/context-search-link.tools.ts';
import type { IssueWorkContextService } from '@/modules/issue/issue-work-context.service.ts';
import type { LinkQueryService } from '@/modules/link-target/link-query.service.ts';
import type { ProjectService } from '@/modules/project/project.service.ts';
import type { SearchService } from '@/modules/search/search.service.ts';

const DOC_ID = '00000000-0000-4000-8000-000000000001';
const ITEM_KEY = '00000000-0000-4000-8000-000000000002';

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
    agentPlanningWritePolicy: 'propose_all',
    createdAt: '2026-12-01T00:00:00.000Z',
  },
];

function principal(overrides: Partial<McpPrincipal> = {}): McpPrincipal {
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
    projectIds: new Set(['proj-1']),
    ...overrides,
  };
}

function makeGuard() {
  const projects = {
    get: vi.fn((_u: string, _ws: string, key: string) =>
      Promise.resolve(PROJECTS.find((p) => p.key === key)),
    ),
    list: vi.fn().mockResolvedValue(PROJECTS),
  } as unknown as ProjectService;
  return new McpToolGuard(new InMemoryTokenBucket(), projects);
}

describe('ContextSearchLinkTools', () => {
  it('get_work_context는 branch 또는 issueKey 없으면 입력 에러를 반환한다', async () => {
    const tools = new ContextSearchLinkTools(
      makeGuard(),
      {} as SearchService,
      {} as LinkQueryService,
      { getWorkContext: vi.fn() } as unknown as IssueWorkContextService,
    );
    const res = await tools.runWorkContext(principal(), {});
    expect(res).toMatchObject({ ok: false, code: 'agent.invalid_input' });
  });

  it('search는 허용되지 않은 프로젝트 결과를 필터링한다', async () => {
    const hitA: SearchHit = {
      type: 'document',
      project: { key: 'ATLAS', name: 'Atlas' },
      documentId: DOC_ID,
      documentKind: 'prd',
    };
    const hitB: SearchHit = {
      type: 'document',
      project: { key: 'WEB', name: 'Web' },
      documentId: DOC_ID,
      documentKind: 'prd',
    };
    const tools = new ContextSearchLinkTools(
      makeGuard(),
      {
        search: vi.fn().mockResolvedValue({ current: [hitA], others: [hitB] }),
      } as unknown as SearchService,
      {} as LinkQueryService,
      {} as IssueWorkContextService,
    );

    const res = await tools.runSearch(principal(), { q: 'PRD' });
    expect(res).toEqual({ ok: true, data: { current: [hitA], others: [] } });
  });

  it('get_links는 프로젝트 범위와 조회 키를 검증하고 서비스를 호출한다', async () => {
    const getLinks = vi.fn().mockResolvedValue({ outgoing: [], incoming: [] });
    const tools = new ContextSearchLinkTools(
      makeGuard(),
      {} as SearchService,
      { getLinks } as unknown as LinkQueryService,
      {} as IssueWorkContextService,
    );

    const forbidden = await tools.runGetLinks(principal(), {
      projectKey: 'WEB',
      documentId: DOC_ID,
      itemKey: ITEM_KEY,
    });
    expect(forbidden).toMatchObject({
      ok: false,
      code: 'agent.project_forbidden',
    });

    const missingKey = await tools.runGetLinks(principal(), {
      projectKey: 'ATLAS',
    });
    expect(missingKey).toMatchObject({
      ok: false,
      code: 'agent.invalid_input',
    });

    const ok = await tools.runGetLinks(principal(), {
      projectKey: 'ATLAS',
      documentId: DOC_ID,
      itemKey: ITEM_KEY,
    });
    expect(ok).toEqual({ ok: true, data: { outgoing: [], incoming: [] } });
    expect(getLinks).toHaveBeenCalledTimes(1);
  });
});
