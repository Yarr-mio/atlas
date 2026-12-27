import { ensureSchemaVersion } from '@polaris/doc-model';
import {
  AgentScope,
  DocumentProposalStatus,
  PlanningKind,
  PlanningWritePolicy,
} from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import type { Database, TenantClient } from '@/infra/prisma/index.ts';
import type { RealtimeBus } from '@/infra/realtime/index.ts';
import { DocWriteMutex } from '@/modules/document/doc-write-mutex.ts';
import { documentHash } from '@/modules/document/document-hash.ts';
import type { DocumentSeedService } from '@/modules/document/document-seed.service.ts';
import type {
  ContentReplacement,
  LiveDocuments,
} from '@/modules/document/live-documents.ts';
import { PlanningAgentWriteService } from '@/modules/planning-proposal/planning-agent-write.service.ts';
import {
  applyPlanningPayload,
  buildOpsPayload,
} from '@/modules/planning-proposal/planning-ops-dispatcher.ts';
import {
  PlanningLive,
  PlanningScope,
} from '@/modules/planning-proposal/planning-runtime.ts';
import { computeProposalTargetHashes } from '@/modules/planning-proposal/planning-target-hashes.ts';
import type { ProjectService } from '@/modules/project/project.service.ts';
import type { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';
import { checkDocument } from '@polaris/doc-model';

describe('PlanningAgentWriteService mixed direct+proposal hashes', () => {
  it('직접 생성과 제안 삭제가 섞인 요청에서 커밋된 실제 자식 UUID로 baseAnchorHashes를 저장한다', async () => {
    const liveDoc = new Y.Doc();
    ensureSchemaVersion(liveDoc);
    const [frameId] = applyPlanningPayload(
      liveDoc,
      buildOpsPayload(PlanningKind.enum.screens, [
        {
          op: 'add_node',
          type: 'frame',
          rect: { x: 0, y: 0, width: 400, height: 300 },
          name: 'Frame F',
        },
      ]),
    ).createdIds;
    if (!frameId) {
      throw new Error('frame fixture missing');
    }

    let createdProposalData: {
      baseRev: string;
      baseAnchorHashes: Record<string, string>;
    } | null = null;
    const tenant = {
      document: {
        findFirst: vi
          .fn()
          .mockResolvedValue({ id: 'doc-1', type: PlanningKind.enum.screens }),
      },
      documentProposal: {
        count: vi.fn().mockResolvedValue(0),
        create: vi.fn().mockImplementation(
          (args: {
            data: {
              baseRev: string;
              baseAnchorHashes: Record<string, string>;
            };
          }) => {
            createdProposalData = args.data;
            return Promise.resolve({
              id: 'prop-1',
              status: DocumentProposalStatus.enum.open,
            });
          },
        ),
      },
    } as unknown as TenantClient;

    const db = { tenant: () => tenant } as unknown as Database;
    const access = {
      authorize: vi.fn().mockResolvedValue({
        workspaceId: 'ws-1',
        userId: 'user-1',
      }),
    } as unknown as WorkspaceAccess;
    const projects = {
      find: vi.fn().mockResolvedValue({
        id: 'proj-1',
        settings: {
          agentPlanningWritePolicy: PlanningWritePolicy.enum.propose_edits,
        },
      }),
    } as unknown as ProjectService;
    const live = {
      open: vi.fn().mockReturnValue(liveDoc),
      replace: vi.fn().mockImplementation((replacement: ContentReplacement) => {
        replacement.write(liveDoc);
        const checked = checkDocument(liveDoc, PlanningKind.enum.screens);
        if (!checked.ok) {
          return Promise.resolve(checked);
        }
        replacement.meta?.onStored?.({
          contentHash: documentHash(checked.content),
        });
        return Promise.resolve({ ok: true });
      }),
    } as unknown as LiveDocuments;
    const bus = { publish: vi.fn() } as unknown as RealtimeBus;

    const service = new PlanningAgentWriteService(
      new PlanningScope(db, access, projects),
      new PlanningLive(
        live,
        {} as DocumentSeedService,
        new DocWriteMutex(),
        bus,
      ),
    );

    const result = await service.applyEdit(
      'user-1',
      { ws: 'team', projectKey: 'ATLAS' },
      {
        kind: PlanningKind.enum.screens,
        intent: 'add child and propose frame deletion',
        ops: [
          {
            op: 'add_node',
            type: 'rectangle',
            parent: frameId,
            rect: { x: 10, y: 20, width: 100, height: 40 },
          },
          { op: 'delete_nodes', nodeIds: [frameId] },
        ],
      },
      {
        grantId: 'grant-1',
        clientName: 'test-agent',
        scopes: new Set([AgentScope.enum.propose, AgentScope.enum.write]),
      },
    );

    const committedChildId = result.applied?.createdIds[0];
    expect(committedChildId).toBeDefined();
    expect(createdProposalData).not.toBeNull();
    expect(
      createdProposalData!.baseAnchorHashes[`item:${committedChildId}`],
    ).toBeDefined();
    expect(createdProposalData!.baseAnchorHashes).toEqual(
      computeProposalTargetHashes(
        liveDoc,
        buildOpsPayload(PlanningKind.enum.screens, [
          { op: 'delete_nodes', nodeIds: [frameId] },
        ]),
      ),
    );
    liveDoc.destroy();
  });
});
