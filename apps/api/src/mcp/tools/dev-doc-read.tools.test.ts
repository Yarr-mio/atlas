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
    connectionId: 'grant-1',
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

const markdownReading = (markdown: string) => ({
  devDocId: DEV_DOC_ID,
  documentId: 'doc-1',
  kind: 'markdown',
  title: '설계',
  path: 'feat-login/design/2026-12-01-design',
  variant: 'human',
  rev: 'rev-1',
  updatedAt: '2026-12-01T00:00:00.000Z',
  frontmatter: '---\n---\n',
  markdown,
  outlineOnly: false,
});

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
    const readDevDoc = vi
      .fn()
      .mockResolvedValue(markdownReading('# 설계\n본문'));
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

  it('나눠 읽으면 이번에 온전히 읽은 절에만 sectionHash를 주고, 나머지는 시작 위치로 다시 읽게 한다 (#439)', async () => {
    const section = (title: string) =>
      `## ${title}\n${'가나다라\n'.repeat(140)}`;
    const markdown = `${section('A')}\n${section('B')}`;
    const tools = new DevDocReadTools(
      makeGuard(),
      {} as DevDocTreeService,
      {
        readDevDoc: vi.fn().mockResolvedValue(markdownReading(markdown)),
      } as unknown as DevDocReadService,
      {} as FixedDocReadService,
    );
    const read = async (range: { offset?: number; limit?: number }) => {
      const res = await tools.runReadDevDoc(principal(), {
        projectKey: 'ATLAS',
        devDocId: DEV_DOC_ID,
        ...range,
      });
      if (!res.ok) throw new Error(res.message);
      const data = res.data as {
        nextOffset: number | null;
        sections: { title: string; offset: number; sectionHash?: string }[];
      };
      return {
        nextOffset: data.nextOffset,
        offsets: data.sections.map(({ offset }) => offset),
        hashed: data.sections
          .filter(({ sectionHash }) => sectionHash !== undefined)
          .map(({ title }) => title),
      };
    };
    const offsets = [0, markdown.indexOf('## B')];

    const first = await read({ limit: 1000 });
    expect(first).toMatchObject({ offsets, hashed: ['A'] });
    expect(first.nextOffset).toBeGreaterThan(offsets[1]!);
    expect(
      await read({ offset: first.nextOffset!, limit: 1000 }),
    ).toMatchObject({ offsets, hashed: [] });
    expect(await read({ offset: offsets[1], limit: 1000 })).toMatchObject({
      offsets,
      hashed: ['B'],
    });
    expect(await read({})).toMatchObject({ offsets, hashed: ['A', 'B'] });
  });

  it('다시 읽는 사이 앞 섹션이 짧아지면 새 응답의 offset으로 한 번 더 읽어 sectionHash를 받는다 (#457)', async () => {
    const before = `## A\n지울 글\n\n## B\n본문\n`;
    const after = before.replace('지울 글', '');
    const tools = new DevDocReadTools(
      makeGuard(),
      {} as DevDocTreeService,
      {
        readDevDoc: vi.fn().mockResolvedValue(markdownReading(after)),
      } as unknown as DevDocReadService,
      {} as FixedDocReadService,
    );
    const readB = async (offset: number) => {
      const res = await tools.runReadDevDoc(principal(), {
        projectKey: 'ATLAS',
        devDocId: DEV_DOC_ID,
        offset,
      });
      if (!res.ok) throw new Error(res.message);
      const { sections } = res.data as {
        sections: { offset: number; sectionHash?: string }[];
      };
      return sections[1]!;
    };

    const shifted = await readB(before.indexOf('## B'));
    expect(shifted).not.toHaveProperty('sectionHash');
    expect(shifted.offset).toBe(after.indexOf('## B'));
    expect((await readB(shifted.offset)).sectionHash).toBeTruthy();
  });

  it('고정 문서는 절 단위로 고칠 수 없어 섹션 목차를 주지 않는다 (#439)', async () => {
    const tools = new DevDocReadTools(
      makeGuard(),
      {} as DevDocTreeService,
      {
        readDevDoc: vi.fn().mockResolvedValue({
          ...markdownReading('## 로그인\n본문'),
          kind: DevDocKind.enum.api_spec,
        }),
      } as unknown as DevDocReadService,
      {} as FixedDocReadService,
    );
    const res = await tools.runReadDevDoc(principal(), {
      projectKey: 'ATLAS',
      devDocId: DEV_DOC_ID,
    });
    expect(res).toMatchObject({ ok: true, data: { sections: [] } });
  });
});
