import type { Project } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { InMemoryTokenBucket } from '@/mcp/core/rate-limiter.ts';
import { FixedDocWriteTools } from '@/mcp/tools/fixed-doc-write.tools.ts';
import type { FixedDocAgentWriteService } from '@/modules/dev-doc/fixed-doc-agent-write.service.ts';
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

function setup() {
  const writer = {
    editErd: vi.fn().mockResolvedValue({ changeId: 'c' }),
    editArchitecture: vi.fn().mockResolvedValue({ changeId: 'c' }),
    editEnvironment: vi.fn().mockResolvedValue({ changeId: 'c' }),
  };
  const guard = new McpToolGuard(new InMemoryTokenBucket(), {
    get: vi.fn().mockResolvedValue(PROJECT),
    list: vi.fn().mockResolvedValue([PROJECT]),
  } as unknown as ProjectService);
  const tools = new FixedDocWriteTools(
    guard,
    writer as unknown as FixedDocAgentWriteService,
  );
  const call = (name: string, scopes: string[], args: object) =>
    tools
      .definitions()
      .find((tool) => tool.name === name)!
      .execute(principal(scopes), args);
  return { writer, tools, call };
}

const CASES = [
  ['edit_erd', 'editErd', { op: 'add_table', name: 'users' }],
  ['edit_architecture', 'editArchitecture', { op: 'add_node', name: 'api' }],
  ['edit_environment', 'editEnvironment', { op: 'add_env_var', name: 'PORT' }],
] as const;

const newTable = (name: string, columnCount: number) => ({
  op: 'add_table',
  name,
  columns: Array.from({ length: columnCount }, (_, i) => ({ name: `c${i}` })),
});

describe('FixedDocWriteTools', () => {
  it.each(CASES)(
    '%s: write 스코프로만 쓰고 토큰의 grantId를 전달한다',
    async (name, method, op) => {
      const { writer, call } = setup();
      const args = { projectKey: 'ATLAS', baseRev: 'r1', ops: [op] };

      expect(await call(name, ['read', 'propose'], args)).toMatchObject({
        ok: false,
        code: 'agent.scope_insufficient',
      });
      expect(writer[method]).not.toHaveBeenCalled();

      expect(await call(name, ['write'], args)).toMatchObject({ ok: true });
      expect(writer[method]).toHaveBeenCalledWith({
        userId: 'user-1',
        params: { ws: 'polaris', projectKey: 'ATLAS' },
        viaGrantId: 'grant-1',
        baseRev: 'r1',
        // 스키마가 보내지 않은 칸을 기본값으로 채우면 수정이 다른 칸을 덮는다
        ops: [op],
      });
    },
  );

  it.each([
    ['연산 없음', []],
    ['51개', Array(51).fill({ op: 'add_table', name: 'a' })],
    ['모르는 칸', [{ op: 'add_table', name: 'a', value: 'x' }]],
    ['모르는 연산', [{ op: 'drop_table', table: 'a' }]],
    ['컬럼이 너무 많은 테이블', [newTable('a', 201)]],
    ['합쳐서 너무 많은 컬럼', [newTable('a', 101), newTable('b', 100)]],
    ['NUL 문자', [{ op: 'add_table', name: 'a', comment: 'x\u0000y' }]],
    ['쓸 수 없는 이름', [{ op: 'add_table', name: 'User Table' }]],
  ])('edit_erd: %s은(는) 받지 않는다', async (_, ops) => {
    const { writer, call } = setup();
    const result = await call('edit_erd', ['write'], {
      projectKey: 'ATLAS',
      ops,
    });
    expect(result.ok).toBe(false);
    expect(writer.editErd).not.toHaveBeenCalled();
  });

  it('edit_erd: 새 테이블의 컬럼은 합쳐서 200개까지 받는다', async () => {
    const { writer, call } = setup();
    const ops = [newTable('a', 100), newTable('b', 100)];
    await call('edit_erd', ['write'], { projectKey: 'ATLAS', ops });
    expect(writer.editErd).toHaveBeenCalled();
  });

  it('절 제목에는 줄바꿈을 넣을 수 없다', async () => {
    const { writer, call } = setup();
    const op = { op: 'append_section', sectionTitle: 'B\n## C', content: '' };
    const result = await call('edit_environment', ['write'], {
      projectKey: 'ATLAS',
      ops: [op],
    });
    expect(result.ok).toBe(false);
    expect(writer.editEnvironment).not.toHaveBeenCalled();
  });

  it('역슬래시로 적은 \\\\u0000 글자는 NUL이 아니다', async () => {
    const { writer, call } = setup();
    const ops = [{ op: 'add_table', name: 'a', comment: '\\\\u0000' }];
    await call('edit_erd', ['write'], { projectKey: 'ATLAS', ops });
    expect(writer.editErd).toHaveBeenCalled();
  });

  it('비밀 값을 적지 말라는 안내가 글을 쓰는 두 도구의 설명에 있다', () => {
    const { tools } = setup();
    const warned = tools
      .definitions()
      .filter(({ description }) => description.includes('비밀번호'))
      .map(({ name }) => name);
    expect(warned).toEqual(['edit_architecture', 'edit_environment']);
  });
});
