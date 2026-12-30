import type { Project } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { InMemoryTokenBucket } from '@/mcp/core/rate-limiter.ts';
import { MCP_WRITE_TEXT_MAX, WRITE_HAS_NUL } from '@/mcp/core/write-limits.ts';
import { DevDocWriteTools } from '@/mcp/tools/dev-doc-write.tools.ts';
import type { CommonDevDocService } from '@/modules/dev-doc/common-dev-doc.service.ts';
import type { DevDocAgentWriteService } from '@/modules/dev-doc/dev-doc-agent-write.service.ts';
import type { DevDocService } from '@/modules/dev-doc/dev-doc.service.ts';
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

describe('DevDocWriteTools', () => {
  it('write 스코프가 없으면 거절한다', async () => {
    const tools = new DevDocWriteTools(
      makeGuard(),
      {} as DevDocService,
      {} as CommonDevDocService,
      {} as DevDocAgentWriteService,
    );
    const res = await tools.runEditDevDoc(principal(['read']), {
      projectKey: 'ATLAS',
      devDocId: DEV_DOC_ID,
      op: 'replace_section',
      sectionTitle: '개요',
      content: '새 본문',
    });
    expect(res).toMatchObject({ ok: false, code: 'agent.scope_insufficient' });
  });

  it.each([
    ['content', { op: 'replace_section', sectionTitle: '개요' }],
    ['newStr', { op: 'str_replace', oldStr: 'a' }],
    ['oldStr', { op: 'str_replace', newStr: 'a' }],
  ])('한 번에 쓰는 %s가 너무 길면 거절한다', async (field, args) => {
    const editMarkdown = vi.fn();
    const tools = new DevDocWriteTools(
      makeGuard(),
      {} as DevDocService,
      {} as CommonDevDocService,
      { editMarkdown } as unknown as DevDocAgentWriteService,
    );
    const res = await tools.runEditDevDoc(principal(['write']), {
      projectKey: 'ATLAS',
      devDocId: DEV_DOC_ID,
      ...args,
      [field]: '가'.repeat(MCP_WRITE_TEXT_MAX + 1),
    });
    expect(res).toMatchObject({ ok: false, code: 'agent.invalid_input' });
    expect(editMarkdown).not.toHaveBeenCalled();
  });

  it.each([
    ['title', { title: '설\0계', markdown: '본문' }],
    ['branchName', { common: false, category: 'design', branchName: 'a\0b' }],
    ['markdown', { markdown: '## A\n앞\0뒤' }],
  ])(
    'create_dev_doc의 %s에 NUL이 있으면 문서를 만들지 않고 입력 오류로 알린다 (#457)',
    async (path, args) => {
      const create = vi.fn();
      const tools = new DevDocWriteTools(
        makeGuard(),
        { create } as unknown as DevDocService,
        { create } as unknown as CommonDevDocService,
        {} as DevDocAgentWriteService,
      );
      const res = await tools.runCreateDevDoc(principal(['write']), {
        projectKey: 'ATLAS',
        title: '문서',
        common: true,
        ...args,
      });
      expect(res).toMatchObject({
        ok: false,
        code: 'agent.invalid_input',
        details: { issues: [{ path, message: WRITE_HAS_NUL }] },
      });
      expect(create).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['sectionTitle', { op: 'append_section', sectionTitle: '개\0요' }],
    ['content', { op: 'append_section', sectionTitle: 'A', content: '\0' }],
    ['oldStr', { op: 'str_replace', oldStr: 'a\0', newStr: 'b' }],
    ['newStr', { op: 'str_replace', oldStr: 'a', newStr: 'b\0' }],
  ])(
    'edit_dev_doc의 %s에 NUL이 있으면 입력 오류로 알린다 (#457)',
    async (path, args) => {
      const editMarkdown = vi.fn();
      const tools = new DevDocWriteTools(
        makeGuard(),
        {} as DevDocService,
        {} as CommonDevDocService,
        { editMarkdown } as unknown as DevDocAgentWriteService,
      );
      const res = await tools.runEditDevDoc(principal(['write']), {
        projectKey: 'ATLAS',
        devDocId: DEV_DOC_ID,
        ...args,
      });
      expect(res).toMatchObject({
        ok: false,
        code: 'agent.invalid_input',
        details: { issues: [{ path, message: WRITE_HAS_NUL }] },
      });
      expect(editMarkdown).not.toHaveBeenCalled();
    },
  );

  it('공통 문서 생성 후 초기 마크다운을 viaGrantId와 함께 기록한다', async () => {
    const commonCreate = vi.fn().mockResolvedValue({
      id: DEV_DOC_ID,
      documents: { human: 'doc-1', agent: null, structured: null },
    });
    const writeInitialMarkdown = vi.fn().mockResolvedValue({
      documentId: 'doc-1',
      variant: 'human',
      changeId: 'chg-1',
      rev: 'rev-1',
    });
    const tools = new DevDocWriteTools(
      makeGuard(),
      {} as DevDocService,
      { create: commonCreate } as unknown as CommonDevDocService,
      { writeInitialMarkdown } as unknown as DevDocAgentWriteService,
    );

    const res = await tools.runCreateDevDoc(principal(['write']), {
      projectKey: 'ATLAS',
      title: '팀 컨벤션',
      common: true,
      markdown: '## 규칙\n한글 작성\n',
    });
    expect(res.ok).toBe(true);
    expect(commonCreate).toHaveBeenCalledTimes(1);
    expect(writeInitialMarkdown).toHaveBeenCalledWith(
      'user-1',
      { ws: 'polaris', projectKey: 'ATLAS', devDocId: DEV_DOC_ID },
      { markdown: '## 규칙\n한글 작성\n', variant: undefined },
      'grant-1',
    );
  });

  it('edit_dev_doc의 필수 인자를 검증한다', async () => {
    const tools = new DevDocWriteTools(
      makeGuard(),
      {} as DevDocService,
      {} as CommonDevDocService,
      { editMarkdown: vi.fn() } as unknown as DevDocAgentWriteService,
    );
    const badStr = await tools.runEditDevDoc(principal(['write']), {
      projectKey: 'ATLAS',
      devDocId: DEV_DOC_ID,
      op: 'str_replace',
      oldStr: 'a',
    });
    expect(badStr).toMatchObject({ ok: false, code: 'agent.invalid_input' });

    const badSection = await tools.runEditDevDoc(principal(['write']), {
      projectKey: 'ATLAS',
      devDocId: DEV_DOC_ID,
      op: 'replace_section',
      content: 'x',
    });
    expect(badSection).toMatchObject({
      ok: false,
      code: 'agent.invalid_input',
    });
  });

  it.each([
    ['replace_section', { content: 'x' }],
    ['append_section', { content: 'x', appendToExisting: true }],
    ['delete_section', {}],
    ['str_replace', { oldStr: 'a', newStr: 'b' }],
  ])(
    '%s에 sectionTitle 없이 expectedSectionHash만 보내면 sectionTitle이 필요하다고 알린다 (#457)',
    async (op, args) => {
      const res = await editWithHash({ op, ...args });
      expect(res).toMatchObject({ ok: false, code: 'agent.invalid_input' });
      expect(res).toHaveProperty(
        'message',
        expect.stringContaining('sectionTitle이 필요합니다'),
      );
    },
  );

  it('새 섹션을 추가하면서 expectedSectionHash를 보내면 baseRev로 잠그라고 알린다 (#457)', async () => {
    const res = await editWithHash({
      op: 'append_section',
      sectionTitle: '새 섹션',
      content: 'x',
    });
    expect(res).toMatchObject({ ok: false, code: 'agent.invalid_input' });
    expect(res).toHaveProperty(
      'message',
      expect.stringContaining('baseRev로 잠그세요'),
    );
  });
});

function editWithHash(args: Record<string, unknown>) {
  const tools = new DevDocWriteTools(
    makeGuard(),
    {} as DevDocService,
    {} as CommonDevDocService,
    { editMarkdown: vi.fn() } as unknown as DevDocAgentWriteService,
  );
  return tools.runEditDevDoc(principal(['write']), {
    projectKey: 'ATLAS',
    devDocId: DEV_DOC_ID,
    expectedSectionHash: 'hash',
    ...args,
  });
}
