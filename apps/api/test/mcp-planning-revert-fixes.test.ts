import {
  addPrdRow,
  ensureSchemaVersion,
  seedPrd,
  selectFlowCanvas,
  selectPolicyTable,
  selectPolicyTableTitles,
} from '@polaris/doc-model';
import { ErrorCode, PlanningKind } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { sha256Hex } from '@/common/crypto/token.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  createMember,
  createPat,
  createTeam,
  type TeamFixture,
} from './support/mcp-fixture.ts';
import { callMcpTool } from './support/mcp-tools-seed.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';

const CONTAINER_TIMEOUT_MS = 120_000;
const POLICY_DEFAULT_COL_COUNT = 5;
const FLOW_TOTAL_STEPS = 3;

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let directToken: string;
let prdId: string;
let policyId: string;
let flowId: string;

const call = <T = unknown>(name: string, args: Record<string, unknown> = {}) =>
  callMcpTool<T>(auth, directToken, name, args);

async function seedEmpty(docId: string, ydoc: Y.Doc) {
  const state = new Uint8Array(Y.encodeStateAsUpdate(ydoc));
  await testDb.db.tenant(team.id).documentContent.create({
    data: {
      workspaceId: team.id,
      documentId: docId,
      state,
      contentHash: sha256Hex(`seed-${docId}`),
      schemaVersion: 1,
      size: state.byteLength,
    },
  });
}

async function readYdoc(docId: string): Promise<Y.Doc> {
  const row = await testDb.db
    .tenant(team.id)
    .documentContent.findUniqueOrThrow({ where: { documentId: docId } });
  const doc = new Y.Doc();
  Y.applyUpdate(doc, row.state);
  return doc;
}

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  team = await createTeam(ctx, 'W14-05 Revert Fixes');
  const member = await createMember(ctx, team, 'member');
  directToken = (
    await createPat(auth, team, member.cookie, {
      name: 'Direct',
      scopes: ['read', 'write'],
    })
  ).token;

  const tenant = testDb.db.tenant(team.id);
  const [prd, policy, flow] = await Promise.all([
    tenant.document.create({
      data: {
        workspaceId: team.id,
        projectId: team.projectDirectId,
        type: PlanningKind.enum.prd,
        createdBy: member.id,
      },
    }),
    tenant.document.create({
      data: {
        workspaceId: team.id,
        projectId: team.projectDirectId,
        type: PlanningKind.enum.policy,
        createdBy: member.id,
      },
    }),
    tenant.document.create({
      data: {
        workspaceId: team.id,
        projectId: team.projectDirectId,
        type: PlanningKind.enum.flow,
        createdBy: member.id,
      },
    }),
  ]);
  prdId = prd.id;
  policyId = policy.id;
  flowId = flow.id;

  const prdDoc = new Y.Doc();
  ensureSchemaVersion(prdDoc);
  seedPrd(prdDoc, { product: '초기제품', author: '효찬' });
  addPrdRow(prdDoc, 'functional', { title: '기본 기능', code: 'FR-01' });
  await seedEmpty(prdId, prdDoc);
  prdDoc.destroy();

  for (const id of [policyId, flowId]) {
    const empty = new Y.Doc();
    ensureSchemaVersion(empty);
    await seedEmpty(id, empty);
    empty.destroy();
  }
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('W14-05 역연산 복구 보강 (#1 #4 #6)', () => {
  it('정책 행 셀 · 표 추가/삭제 · 흐름 삭제 · 단계 연결선 되돌리기를 손실 없이 복구한다 (#1 #4)', async () => {
    const added = await call<{
      applied: { changeId: string; createdIds: string[] };
    }>('edit_policy', {
      projectKey: 'ATLAS',
      documentId: policyId,
      intent: '정책표 추가',
      ops: [{ op: 'add_table', title: '환불 정책' }],
    });
    const tableId = added.body.applied.createdIds[0]!;
    const docWithTable = await readYdoc(policyId);
    const table = selectPolicyTable(docWithTable, tableId)!;
    const rowId = table.rows[0]!.id;
    const colId = table.columns[0]!.id;
    docWithTable.destroy();

    await call('edit_policy', {
      projectKey: 'ATLAS',
      documentId: policyId,
      intent: '멀티라인 셀',
      ops: [
        { op: 'set_cell', rowId, columnId: colId, value: '첫 줄\n둘째 줄' },
      ],
    });
    const delRow = await call<{ applied: { changeId: string } }>(
      'edit_policy',
      {
        projectKey: 'ATLAS',
        documentId: policyId,
        intent: '행 삭제',
        ops: [{ op: 'delete_row', rowId }],
      },
    );
    await call('revert_change', {
      projectKey: 'ATLAS',
      changeId: delRow.body.applied.changeId,
    });
    const afterRow = await readYdoc(policyId);
    expect(
      selectPolicyTable(afterRow, tableId)?.rows.find((r) => r.id === rowId)
        ?.cells[colId],
    ).toBe('첫 줄\n둘째 줄');
    afterRow.destroy();

    const delTable = await call<{ applied: { changeId: string } }>(
      'edit_policy',
      {
        projectKey: 'ATLAS',
        documentId: policyId,
        intent: '표 삭제',
        ops: [{ op: 'delete_table', tableId }],
      },
    );
    await call('revert_change', {
      projectKey: 'ATLAS',
      changeId: delTable.body.applied.changeId,
    });
    const afterTable = await readYdoc(policyId);
    expect(selectPolicyTable(afterTable, tableId)?.columns.length).toBe(
      POLICY_DEFAULT_COL_COUNT,
    );
    expect(selectPolicyTable(afterTable, tableId)?.rows.length).toBe(1);
    afterTable.destroy();

    const addTemp = await call<{
      applied: { changeId: string; createdIds: string[] };
    }>('edit_policy', {
      projectKey: 'ATLAS',
      documentId: policyId,
      intent: '되돌릴 표 추가',
      ops: [{ op: 'add_table', title: '임시 표' }],
    });
    await call('revert_change', {
      projectKey: 'ATLAS',
      changeId: addTemp.body.applied.changeId,
    });
    const afterTemp = await readYdoc(policyId);
    expect(
      selectPolicyTableTitles(afterTemp).some(
        (t) => t.id === addTemp.body.applied.createdIds[0],
      ),
    ).toBe(false);
    afterTemp.destroy();

    const addedFlow = await call<{ applied: { createdIds: string[] } }>(
      'edit_flow',
      {
        projectKey: 'ATLAS',
        documentId: flowId,
        intent: '흐름 생성',
        ops: [{ op: 'add_flow', title: '결제 흐름' }],
      },
    );
    const fId = addedFlow.body.applied.createdIds[0]!;
    const s1 = await call<{ applied: { createdIds: string[] } }>('edit_flow', {
      projectKey: 'ATLAS',
      documentId: flowId,
      intent: '단계 1',
      ops: [{ op: 'add_step', flowId: fId, stepType: 'action', title: '확인' }],
    });
    const s2 = await call<{ applied: { createdIds: string[] } }>('edit_flow', {
      projectKey: 'ATLAS',
      documentId: flowId,
      intent: '단계 2',
      ops: [{ op: 'add_step', flowId: fId, stepType: 'end', title: '끝' }],
    });
    const stepA = s1.body.applied.createdIds[0]!;
    const stepB = s2.body.applied.createdIds[0]!;
    await call('edit_flow', {
      projectKey: 'ATLAS',
      documentId: flowId,
      intent: '연결선',
      ops: [
        { op: 'add_edge', fromStepId: stepA, toStepId: stepB, label: '다음' },
      ],
    });

    const delStep = await call<{ applied: { changeId: string } }>('edit_flow', {
      projectKey: 'ATLAS',
      documentId: flowId,
      intent: '단계 삭제',
      ops: [{ op: 'delete_items', itemIds: [stepA] }],
    });
    await call('revert_change', {
      projectKey: 'ATLAS',
      changeId: delStep.body.applied.changeId,
    });
    const afterStep = await readYdoc(flowId);
    expect(selectFlowCanvas(afterStep, fId).edges.length).toBe(1);
    afterStep.destroy();

    const delFlow = await call<{ applied: { changeId: string } }>('edit_flow', {
      projectKey: 'ATLAS',
      documentId: flowId,
      intent: '흐름 삭제',
      ops: [{ op: 'delete_flow', flowId: fId }],
    });
    await call('revert_change', {
      projectKey: 'ATLAS',
      changeId: delFlow.body.applied.changeId,
    });
    const afterFlow = await readYdoc(flowId);
    expect(selectFlowCanvas(afterFlow, fId).steps.length).toBe(
      FLOW_TOTAL_STEPS,
    );
    expect(selectFlowCanvas(afterFlow, fId).edges.length).toBe(1);
    afterFlow.destroy();
  });

  it('prd_info 수정 후 다시 고치면 revert가 충돌로 막힌다 (#6)', async () => {
    const first = await call<{ applied: { changeId: string } }>('edit_prd', {
      projectKey: 'ATLAS',
      documentId: prdId,
      intent: '제품명 변경 1',
      ops: [{ op: 'set_info', field: 'product', value: '에이전트제품' }],
    });
    await call('edit_prd', {
      projectKey: 'ATLAS',
      documentId: prdId,
      intent: '제품명 변경 2',
      ops: [{ op: 'set_info', field: 'product', value: '사람이수정' }],
    });
    const rev = await call<{ code: string }>('revert_change', {
      projectKey: 'ATLAS',
      changeId: first.body.applied.changeId,
    });
    expect(rev.isError).toBe(true);
    expect(rev.body.code).toBe(ErrorCode.DocumentRevertConflict);
  });
});
