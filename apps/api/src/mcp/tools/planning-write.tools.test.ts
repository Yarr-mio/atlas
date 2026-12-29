import { AgentScope, PlanningKind } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { PlanningWriteTools } from '@/mcp/tools/planning-write.tools.ts';
import type { PlanningAgentWriteService } from '@/modules/planning-proposal/planning-agent-write.service.ts';

function makePrincipal(scopes: AgentScope[]): McpPrincipal {
  return {
    actor: {
      workspaceId: 'ws-1',
      slug: 'polaris',
      name: 'Polaris',
      userId: 'user-1',
      role: 'member',
    },
    userName: '테스터',
    userEmail: 'test@example.com',
    grantId: 'grant-1',
    connectionId: 'grant-1',
    grantType: 'pat',
    clientName: 'PAT',
    scopes: new Set(scopes),
    projectIds: new Set(),
  };
}

/** 에이전트가 tools/list로 받는 edit_screen_canvas 입력 스키마 */
interface OpJsonSchema {
  description?: string;
  properties: Record<string, OpJsonSchema>;
  items: OpJsonSchema;
  oneOf: OpJsonSchema[];
  const?: string;
}

const CANVAS_TOOL = 'edit_screen_canvas';

function canvasTool() {
  const tool = new PlanningWriteTools(
    {} as McpToolGuard,
    {} as PlanningAgentWriteService,
  )
    .definitions()
    .find((def) => def.name === CANVAS_TOOL)!;
  const schema = z.toJSONSchema(tool.inputSchema!, {
    io: 'input',
  }) as unknown as OpJsonSchema;
  const op = (name: string) =>
    schema.properties['ops']!.items.oneOf.find(
      (option) => option.properties['op']!.const === name,
    )!.properties;
  return { description: tool.description, op };
}

describe('edit_screen_canvas 좌표 안내 (#462)', () => {
  it('도구 설명에 좌표 기준과 예가 있다', () => {
    const { description } = canvasTool();
    expect(description).toContain('부모의 왼쪽 위 기준');
    expect(description).toContain('최상위 노드만 캔버스 기준');
    expect(description).toContain('x=624가 아니라 x=24');
  });

  it.each(['add_node', 'update_node'])(
    '%s의 rect 위치 칸에 부모 기준이라고 적혀 있다',
    (name) => {
      const rect = canvasTool().op(name)['rect']!;
      for (const key of ['x', 'y']) {
        const { description } = rect.properties[key]!;
        expect(description).toContain('부모의 왼쪽 위에서');
        expect(description).toContain('최상위 노드만 캔버스 기준');
      }
    },
  );

  it('선의 점은 그 선의 상자 기준, 부모를 바꿔도 보이는 자리는 그대로라고 알려 준다', () => {
    const { op } = canvasTool();
    expect(op('add_node')['points']!.description).toContain(
      '이 노드의 왼쪽 위 기준',
    );
    expect(
      op('update_node')['patch']!.properties['points']!.description,
    ).toContain('이 노드의 왼쪽 위 기준');
    expect(op('move_node')['parent']!.description).toContain('자리는 그대로');
  });
});

describe('edit_screen_canvas 시작 화면 안내 (#518)', () => {
  it('시작 화면 지정이 언제 제안이 되는지 도구 설명에 있다', () => {
    const { description } = canvasTool();
    expect(description).toContain('시작 화면은 문서에 하나');
    expect(description).toContain('시작 화면 지정만 제안');
  });
});

describe('PlanningWriteTools', () => {
  it('기획 문서 5종 쓰기 도구를 등록하고 propose/write 스코프를 전달한다', async () => {
    const applyEdit = vi.fn().mockResolvedValue({
      documentId: 'doc-1',
      kind: PlanningKind.enum.prd,
      policy: 'propose_edits',
      applied: { opsCount: 1, changeId: 'ch-1', rev: 'r1', createdIds: [] },
      proposal: null,
    });
    const guard = {
      checkWriteAny: vi.fn().mockResolvedValue(null),
      resolveProject: vi.fn().mockResolvedValue({
        ok: true,
        project: { id: 'p1', key: 'ATLAS' },
      }),
      run: (fn: () => Promise<unknown>) => fn(),
    } as unknown as McpToolGuard;
    const tools = new PlanningWriteTools(guard, {
      applyEdit,
    } as unknown as PlanningAgentWriteService);

    const defs = tools.definitions();
    expect(defs.map((d) => d.name)).toEqual([
      'edit_prd',
      'edit_ia',
      'edit_policy',
      'edit_flow',
      'edit_screen_specs',
      'edit_screen_canvas',
    ]);

    const editPrdName = 'edit_prd';
    const editPrd = defs.find((d) => d.name === editPrdName)!;
    const principal = makePrincipal([AgentScope.enum.propose]);
    const res = await editPrd.execute(principal, {
      projectKey: 'ATLAS',
      intent: '요구사항 추가',
      ops: [{ op: 'add_row', table: 'functional', cells: { title: '알림' } }],
    });

    expect(res.ok).toBe(true);
    expect(applyEdit).toHaveBeenCalledTimes(1);
    const callArgs = applyEdit.mock.calls[0] as unknown[];
    expect(callArgs[2]).toMatchObject({ kind: 'prd', intent: '요구사항 추가' });
  });
});
