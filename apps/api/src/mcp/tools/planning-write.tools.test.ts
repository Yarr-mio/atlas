import { AgentScope, PlanningKind } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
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
    grantType: 'pat',
    clientName: 'PAT',
    scopes: new Set(scopes),
    projectIds: new Set(),
  };
}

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
