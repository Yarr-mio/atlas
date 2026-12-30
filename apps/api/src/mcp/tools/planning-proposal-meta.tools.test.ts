import { AgentScope } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { PlanningProposalMetaTools } from '@/mcp/tools/planning-proposal-meta.tools.ts';
import type { DocumentLinkWriteService } from '@/modules/planning-proposal/document-link-write.service.ts';
import type { DocumentProposalService } from '@/modules/planning-proposal/document-proposal.service.ts';
import type { VersionService } from '@/modules/version/version.service.ts';

const DOC_ID = '01950000-0000-7000-8000-000000000001';
const ITEM_ID = '01950000-0000-7000-8000-000000000002';

const ToolName = {
  ListProposals: 'list_proposals',
  LinkItems: 'link_items',
  WriteNoteDraft: 'write_change_note_draft',
} as const;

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

describe('PlanningProposalMetaTools', () => {
  it('list_proposals · link_items · write_change_note_draft 도구를 실행한다', async () => {
    const listByTarget = vi.fn().mockResolvedValue({ items: [], openCount: 0 });
    const link = vi.fn().mockResolvedValue({
      created: true,
      linkId: 'l1',
      changeId: 'c1',
    });
    const writeChangeNoteDraft = vi.fn().mockResolvedValue({
      documentId: DOC_ID,
      draftChangeSummary: '요약',
      draftChangeReason: '사유',
      updatedAt: '2026-12-24T00:00:00.000Z',
    });
    const guard = {
      checkRead: vi.fn().mockResolvedValue(null),
      checkWrite: vi.fn().mockResolvedValue(null),
      checkWriteAny: vi.fn().mockResolvedValue(null),
      resolveProject: vi.fn().mockResolvedValue({
        ok: true,
        project: { id: 'p1', key: 'ATLAS' },
      }),
      run: (fn: () => Promise<unknown>) => fn(),
    } as unknown as McpToolGuard;
    const tools = new PlanningProposalMetaTools(
      guard,
      { listByTarget } as unknown as DocumentProposalService,
      { link } as unknown as DocumentLinkWriteService,
      { writeChangeNoteDraft } as unknown as VersionService,
    );

    const defs = tools.definitions();
    const principal = makePrincipal([
      AgentScope.enum.read,
      AgentScope.enum.write,
    ]);

    await defs
      .find((d) => d.name === ToolName.ListProposals)!
      .execute(principal, { projectKey: 'ATLAS', kind: 'prd' });
    expect(listByTarget).toHaveBeenCalledTimes(1);

    const listProposals = defs.find((d) => d.name === ToolName.ListProposals)!;
    expect(listProposals.description).toContain('documentId 또는 kind');
    expect(
      await listProposals.execute(principal, { projectKey: 'ATLAS' }),
    ).toMatchObject({ ok: false, code: 'request.invalid' });
    expect(listByTarget).toHaveBeenCalledTimes(1);

    await defs
      .find((d) => d.name === ToolName.LinkItems)!
      .execute(principal, {
        projectKey: 'ATLAS',
        sourceDocumentId: DOC_ID,
        sourceItemId: ITEM_ID,
        targetDocumentId: DOC_ID,
        targetItemId: ITEM_ID,
      });
    expect(link).toHaveBeenCalledTimes(1);

    await defs
      .find((d) => d.name === ToolName.WriteNoteDraft)!
      .execute(principal, {
        projectKey: 'ATLAS',
        documentId: DOC_ID,
        changeSummary: '요약',
        changeReason: '사유',
      });
    expect(writeChangeNoteDraft).toHaveBeenCalledTimes(1);
  });

  it('list_proposals 칸 설명은 documentId와 kind 중 하나가 필요하다고 알린다', () => {
    const listProposals = new PlanningProposalMetaTools(
      {} as McpToolGuard,
      {} as DocumentProposalService,
      {} as DocumentLinkWriteService,
      {} as VersionService,
    )
      .definitions()
      .find((d) => d.name === ToolName.ListProposals)!;
    const schema = z.toJSONSchema(listProposals.inputSchema!, { io: 'input' });
    for (const key of ['documentId', 'kind']) {
      expect(schema.properties?.[key]).toMatchObject({
        description: 'documentId와 kind 중 하나는 필수',
      });
    }
    expect(schema.required).toEqual(['projectKey']);
  });
});
