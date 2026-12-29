import {
  ensureSchemaVersion,
  prdSectionBody,
  seedPrd,
  selectPrdSections,
} from '@polaris/doc-model';
import {
  AgentScope,
  ErrorCode,
  PlanningKind,
  PlanningWritePolicy,
  type PrdEditOp,
} from '@polaris/schema';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import type { Database, TenantClient } from '@/infra/prisma/index.ts';
import type { RealtimeBus } from '@/infra/realtime/index.ts';
import { DocWriteMutex } from '@/modules/document/doc-write-mutex.ts';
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
import { partitionPlanningOps } from '@/modules/planning-proposal/planning-write-split.ts';
import type { ProjectService } from '@/modules/project/project.service.ts';
import type { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

const { propose_all, propose_edits, propose_creates, direct_all } =
  PlanningWritePolicy.enum;

const write = (sectionKey: string, text: string): PrdEditOp => ({
  op: 'update_section',
  sectionKey,
  mode: 'append',
  text,
});
const BLANK = write('overview', '개요');
const FILLED = write('goals', '둘째 목표');

let doc: Y.Doc;

const sectionText = (key: string): string => {
  const section = selectPrdSections(doc).find((item) => item.key === key)!;
  return prdSectionBody(doc, section.id)!.toJSON();
};
const writeAsHuman = (op: PrdEditOp) =>
  applyPlanningPayload(doc, buildOpsPayload(PlanningKind.enum.prd, [op]));

beforeEach(() => {
  doc = new Y.Doc();
  ensureSchemaVersion(doc);
  seedPrd(doc, { product: 'Atlas' });
  writeAsHuman(write('goals', '첫 목표'));
});
afterEach(() => doc.destroy());

describe('쓰기 정책은 빈 곳을 채우는지로 나눈다 (#517)', () => {
  it.each([
    [propose_edits, [BLANK], [FILLED]],
    [propose_creates, [FILLED], [BLANK]],
    [propose_all, [], [BLANK, FILLED]],
    [direct_all, [BLANK, FILLED], []],
  ])('%s', (policy, directOps, proposedOps) => {
    expect(
      partitionPlanningOps(
        doc,
        policy,
        buildOpsPayload(PlanningKind.enum.prd, [BLANK, FILLED]),
      ),
    ).toMatchObject({ directOps, proposedOps });
  });
});

describe('비었는지는 쓰는 순간의 문서로 본다 (#517)', () => {
  /** 사본으로 판정한 뒤 열린 문서에 쓰기 직전에 beforeWrite가 끼어든다 */
  function serviceWith(beforeWrite: () => void) {
    const created: { opsJson: { ops: unknown[] } }[] = [];
    const tenant = {
      document: {
        findFirst: vi
          .fn()
          .mockResolvedValue({ id: 'doc-1', type: PlanningKind.enum.prd }),
      },
      documentProposal: {
        count: vi.fn().mockResolvedValue(0),
        create: vi
          .fn()
          .mockImplementation(
            ({ data }: { data: { opsJson: { ops: unknown[] } } }) => {
              created.push(data);
              return Promise.resolve({ id: 'prop-1', status: 'open' });
            },
          ),
      },
    } as unknown as TenantClient;
    const live = {
      open: () => doc,
      replace: ({ write: apply, meta }: ContentReplacement) =>
        Promise.resolve().then(() => {
          beforeWrite();
          apply(doc);
          meta?.onStored?.({ contentHash: 'after' });
          return { ok: true };
        }),
    } as unknown as LiveDocuments;
    const service = new PlanningAgentWriteService(
      new PlanningScope(
        { tenant: () => tenant } as unknown as Database,
        {
          authorize: () =>
            Promise.resolve({ workspaceId: 'ws-1', userId: 'user-1' }),
        } as unknown as WorkspaceAccess,
        {
          find: () =>
            Promise.resolve({
              id: 'proj-1',
              settings: { agentPlanningWritePolicy: propose_edits },
            }),
        } as unknown as ProjectService,
      ),
      new PlanningLive(live, {} as DocumentSeedService, new DocWriteMutex(), {
        publish: vi.fn(),
      } as unknown as RealtimeBus),
    );
    const edit = (ops: PrdEditOp[]) =>
      service.applyEdit(
        'user-1',
        { ws: 'team', projectKey: 'ATLAS' },
        { kind: PlanningKind.enum.prd, intent: '개요 쓰기', ops },
        {
          grantId: 'grant-1',
          clientName: 'agent',
          scopes: new Set([AgentScope.enum.propose, AgentScope.enum.write]),
        },
      );
    return { edit, created };
  }

  it('그 사이 누가 먼저 내용을 썼으면 덮거나 덧붙이지 않고 수정으로 제안한다', async () => {
    let interrupted = false;
    const { edit, created } = serviceWith(() => {
      if (!interrupted) {
        interrupted = true;
        writeAsHuman(write('overview', '사람이 먼저 쓴 개요'));
      }
    });
    const result = await edit([BLANK, write('problem', '문제')]);

    expect(result.applied?.opsCount).toBe(1);
    expect(result.proposal?.changes).toMatchObject([
      { opKind: 'edit', label: 'PRD 절에 내용 덧붙임' },
    ]);
    expect(created.map(({ opsJson }) => opsJson.ops)).toEqual([[BLANK]]);
    expect(sectionText('overview')).toBe(
      '<paragraph>사람이 먼저 쓴 개요</paragraph>',
    );
    expect(sectionText('problem')).toBe('<paragraph>문제</paragraph>');
  });

  it('쓸 때마다 상태가 뒤집히면 끝없이 되풀이하지 않고 개정 충돌로 알린다', async () => {
    let filled = false;
    const { edit, created } = serviceWith(() => {
      filled = !filled;
      writeAsHuman({
        op: 'update_section',
        sectionKey: 'overview',
        mode: 'replace',
        text: filled ? '채움' : '',
      });
    });
    await expect(edit([BLANK, write('problem', '문제')])).rejects.toMatchObject(
      { code: ErrorCode.DocumentRevConflict },
    );
    expect(created).toEqual([]);
    expect(sectionText('problem')).toBe('');
  });
});
