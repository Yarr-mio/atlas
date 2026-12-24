import { DevDocKind, type DevDocTree, type Project } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { InMemoryTokenBucket } from '@/mcp/core/rate-limiter.ts';
import { DevDocReadTools } from '@/mcp/tools/dev-doc-read.tools.ts';
import type { DevDocReadService } from '@/modules/dev-doc/dev-doc-read.service.ts';
import type { DevDocTreeService } from '@/modules/dev-doc/dev-doc-tree.service.ts';
import type { FixedDocReadService } from '@/modules/dev-doc/fixed-doc-read.service.ts';
import type { ProjectService } from '@/modules/project/project.service.ts';

const DEV_DOC_ID = '00000000-0000-4000-8000-000000000010';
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
    grantType: 'pat',
    clientName: 'PAT',
    scopes: new Set(['read']),
    projectIds: new Set(),
  };
}

function makeGuard() {
  return new McpToolGuard(new InMemoryTokenBucket(), {
    get: vi.fn().mockResolvedValue(PROJECT),
    list: vi.fn().mockResolvedValue([PROJECT]),
  } as unknown as ProjectService);
}

describe('DevDocReadTools', () => {
  it('list_dev_docs는 보관 브랜치와 카테고리를 필터링한다', async () => {
    const tree: DevDocTree = {
      common: [
        {
          id: DEV_DOC_ID,
          kind: 'api_spec',
          title: 'API 명세',
          fileName: 'api-spec',
          assigneeIds: [],
          status: null,
        },
      ],
      repositories: [],
      branches: [
        {
          id: 'b-1',
          name: 'feat/login',
          slug: 'feat-login',
          status: 'active',
          repository: null,
          assignees: [],
          createdAt: '2026-12-01T00:00:00.000Z',
          docs: [
            {
              id: 'd-1',
              title: '설계',
              fileName: 'design',
              category: 'design',
              status: null,
            },
            {
              id: 'd-2',
              title: '구현',
              fileName: 'impl',
              category: 'plan',
              status: null,
            },
          ],
        },
        {
          id: 'b-2',
          name: 'old/branch',
          slug: 'old-branch',
          status: 'archived',
          repository: null,
          assignees: [],
          createdAt: '2026-12-01T00:00:00.000Z',
          docs: [],
        },
      ],
    };
    const tools = new DevDocReadTools(
      makeGuard(),
      { tree: vi.fn().mockResolvedValue(tree) } as unknown as DevDocTreeService,
      {} as DevDocReadService,
      {} as FixedDocReadService,
    );
    const res = await tools.runListDevDocs(principal(), {
      projectKey: 'ATLAS',
      branch: 'feat/login',
      category: 'design',
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const data = res.data as DevDocTree;
    expect(data.common).toEqual([]);
    expect(data.branches).toHaveLength(1);
    expect(data.branches[0]?.docs.map((d) => d.id)).toEqual(['d-1']);
  });

  it('read_dev_doc와 get_api_spec은 분할 결과를 돌려준다', async () => {
    const readDevDoc = vi.fn().mockResolvedValue({
      devDocId: DEV_DOC_ID,
      documentId: 'doc-1',
      kind: 'markdown',
      title: '설계',
      path: 'feat-login/design/2026-12-01-design',
      variant: 'human',
      rev: 'rev-1',
      updatedAt: '2026-12-01T00:00:00.000Z',
      frontmatter: '---\n---\n',
      markdown: '# 설계\n본문',
      outlineOnly: false,
      sections: [],
    });
    const fixedRead = vi
      .fn()
      .mockResolvedValue({ markdown: '# API 명세\n', outlineOnly: false });
    const tools = new DevDocReadTools(
      makeGuard(),
      {} as DevDocTreeService,
      { readDevDoc } as unknown as DevDocReadService,
      { read: fixedRead } as unknown as FixedDocReadService,
    );

    const docRes = await tools.runReadDevDoc(principal(), {
      projectKey: 'ATLAS',
      devDocId: DEV_DOC_ID,
    });
    expect(docRes.ok).toBe(true);
    expect(readDevDoc).toHaveBeenCalledTimes(1);

    const apiRes = await tools.runGetApiSpec(principal(), {
      projectKey: 'ATLAS',
      tags: ['auth'],
    });
    expect(apiRes).toMatchObject({
      ok: true,
      data: { kind: DevDocKind.enum.api_spec, truncated: false },
    });
    expect(fixedRead).toHaveBeenCalledWith(
      'user-1',
      { ws: 'polaris', projectKey: 'ATLAS' },
      DevDocKind.enum.api_spec,
      { tags: ['auth'], repos: undefined },
    );
  });
});
