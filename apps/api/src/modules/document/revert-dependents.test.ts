import {
  addAcceptance,
  addApiResponse,
  addFlow,
  addFlowEdge,
  addFlowStep,
  addIaLink,
  addIaNode,
  addPolicyRelation,
  addPolicyRow,
  addPolicyTable,
  addScreenNode,
  addScreenState,
  selectFlowNodes,
  selectIaNodes,
  selectPolicyTable,
  setPolicyCell,
} from '@polaris/doc-model';
import { ErrorCode, PlanningKind } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  applyUpsertEndpoint,
  applyUpsertSchema,
} from '@/modules/dev-doc/api-spec-agent-ops.ts';
import { applyInverseOps } from '@/modules/document/document-inverse-ops.ts';
import {
  type AnyPlanningOp,
  applyPlanningPayload,
  buildOpsPayload,
} from '@/modules/planning-proposal/planning-ops-dispatcher.ts';

const AT = { x: 0, y: 0 };
const FRAME = {
  type: 'frame',
  parent: null,
  name: '화면',
  rect: { ...AT, width: 390, height: 844 },
} as const;
const CONFLICT: unknown = expect.objectContaining({
  code: ErrorCode.DocumentRevertConflict,
});

/** AI의 추가 하나를 바로 반영한다. id는 추가된 항목 */
function agentAdds(doc: Y.Doc, kind: PlanningKind, op: AnyPlanningOp) {
  const { createdIds, inverseOps } = applyPlanningPayload(
    doc,
    buildOpsPayload(kind, [op]),
  );
  return { id: createdIds[0]!, inverseOps };
}

const { policy, flow, ia, screens } = PlanningKind.enum;

/** 사람이 쓰던 문서에 AI가 항목을 추가하고, 그 뒤 사람이 그 안에 내용을 더한다 */
const CASES = {
  '정책 표의 행': (doc: Y.Doc) => {
    const added = agentAdds(doc, policy, { op: 'add_table', title: 'AI 표' });
    return { ...added, human: () => addPolicyRow(doc, added.id) };
  },
  '정책 열에 쓴 글': (doc: Y.Doc) => {
    const table = addPolicyTable(doc, { title: '표', at: AT });
    const added = agentAdds(doc, policy, {
      op: 'add_column',
      tableId: table.tableId,
      title: 'AI 열',
    });
    const cell = { rowId: table.rowId!, columnId: added.id };
    return { ...added, human: () => setPolicyCell(doc, cell, '사람이 쓴 글') };
  },
  '정책 행의 관계선': (doc: Y.Doc) => {
    const table = addPolicyTable(doc, { title: '표', at: AT });
    const added = agentAdds(doc, policy, {
      op: 'add_row',
      tableId: table.tableId,
    });
    const relation = { kind: 'row', from: table.rowId!, to: added.id } as const;
    return { ...added, human: () => addPolicyRelation(doc, relation) };
  },
  '흐름의 단계': (doc: Y.Doc) => {
    const added = agentAdds(doc, flow, { op: 'add_flow', title: 'AI 흐름' });
    const step = { flowId: added.id, stepType: 'action', at: AT } as const;
    return { ...added, human: () => addFlowStep(doc, step) };
  },
  '흐름 단계의 연결선': (doc: Y.Doc) => {
    const flowId = addFlow(doc);
    const from = selectFlowNodes(doc, flowId)[0]!.id;
    const added = agentAdds(doc, flow, {
      op: 'add_step',
      flowId,
      stepType: 'action',
    });
    return { ...added, human: () => addFlowEdge(doc, from, added.id) };
  },
  'IA 노드의 이동 연결': (doc: Y.Doc) => {
    const from = addIaNode(doc, { parent: null, title: '원래' })!;
    const added = agentAdds(doc, ia, {
      op: 'add_node',
      parentId: null,
      title: 'AI 노드',
    });
    return { ...added, human: () => addIaLink(doc, { from, to: added.id }) };
  },
  '기능 명세의 인수 기준': (doc: Y.Doc) => {
    const targetId = addScreenNode(doc, FRAME)!;
    const added = agentAdds(doc, screens, {
      op: 'add_feature',
      targetId,
      fields: { name: 'AI 기능' },
    });
    const criterion = { condition: '조건', action: '행동', expected: '결과' };
    return { ...added, human: () => addAcceptance(doc, added.id, criterion) };
  },
  '화면의 상태': (doc: Y.Doc) => {
    const added = agentAdds(doc, screens, { op: 'add_node', ...FRAME });
    const state = { name: '사람 상태', kind: 'empty' } as const;
    return { ...added, human: () => addScreenState(doc, added.id, state) };
  },
  'API 엔드포인트의 응답': (doc: Y.Doc) => {
    const { endpointId: id, inverseOps } = applyUpsertEndpoint(doc, {
      method: 'get',
      path: '/orders',
    });
    const response = { parent: id, status: 404 };
    return { id, inverseOps, human: () => addApiResponse(doc, response) };
  },
  'API 스키마를 고른 응답': (doc: Y.Doc) => {
    const { endpointId: parent } = applyUpsertEndpoint(doc, {
      method: 'get',
      path: '/orders',
    });
    const { schemaId: id, inverseOps } = applyUpsertSchema(doc, {
      name: 'Order',
      fields: [],
    });
    const response = { parent, status: 200, schema: id };
    return { id, inverseOps, human: () => addApiResponse(doc, response) };
  },
};

const liveCount = (doc: Y.Doc) =>
  [...doc.getMap<Y.Map<unknown>>('items').values()].filter(
    (item) => item.get('deleted') !== true,
  ).length;

describe('AI의 추가를 되돌릴 때 나중에 딸린 내용', () => {
  it.each(Object.entries(CASES))(
    '%s: 나중에 생겼으면 거절한다',
    (_name, setUp) => {
      const doc = new Y.Doc();
      const { inverseOps, human } = setUp(doc);
      expect(human()).toBeTruthy();
      expect(() => applyInverseOps(doc, inverseOps)).toThrow(CONFLICT);
    },
  );

  it.each(Object.entries(CASES))(
    '%s: 없으면 함께 만든 것까지 모두 되돌린다',
    (_name, setUp) => {
      const doc = new Y.Doc();
      const { id, inverseOps } = setUp(doc);
      const ownIds = new Set(
        inverseOps.flatMap((op) => ('itemId' in op ? [op.itemId] : [])),
      );
      const before = liveCount(doc);
      applyInverseOps(doc, inverseOps);
      expect(ownIds).toContain(id);
      expect(liveCount(doc)).toBe(before - ownIds.size);
    },
  );

  it('흐름을 되돌리면 함께 생긴 시작 단계도 남지 않는다', () => {
    const doc = new Y.Doc();
    const { id, inverseOps } = agentAdds(doc, flow, { op: 'add_flow' });
    expect(selectFlowNodes(doc, id)).toHaveLength(1);
    applyInverseOps(doc, inverseOps);
    expect(selectFlowNodes(doc, id)).toEqual([]);
    expect(liveCount(doc)).toBe(0);
  });

  it('IA 하위 노드는 위로 올라와 남으므로 상위 추가를 되돌린다', () => {
    const doc = new Y.Doc();
    const { id, inverseOps } = agentAdds(doc, ia, {
      op: 'add_node',
      parentId: null,
      title: 'AI 노드',
    });
    addIaNode(doc, { parent: id, title: '사람 노드' });
    applyInverseOps(doc, inverseOps);
    expect(selectIaNodes(doc).map(({ title }) => title)).toEqual(['사람 노드']);
  });

  it('딸린 내용을 먼저 지우면 되돌린다', () => {
    const doc = new Y.Doc();
    const table = addPolicyTable(doc, { title: '표', at: AT });
    const { id: columnId, inverseOps } = agentAdds(doc, policy, {
      op: 'add_column',
      tableId: table.tableId,
      title: 'AI 열',
    });
    const cell = { rowId: table.rowId!, columnId };
    setPolicyCell(doc, cell, '사람이 쓴 글');
    setPolicyCell(doc, cell, '');
    applyInverseOps(doc, inverseOps);
    const ids = selectPolicyTable(doc, table.tableId)!.columns.map((c) => c.id);
    expect(ids).not.toContain(columnId);
  });
});
