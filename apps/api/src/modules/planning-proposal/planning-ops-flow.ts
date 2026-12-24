import {
  addFlow,
  addFlowEdge,
  addFlowNote,
  addFlowStep,
  deleteFlow,
  deleteFlowItems,
  DocShare,
  selectFlowCanvas,
  setFlowLabel,
  updateFlowInfo,
} from '@polaris/doc-model';
import {
  classifyPlanningOpKind,
  type DocumentProposalChangeSummary,
  type FlowEditOp,
  FlowItemType,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  assertFound,
  createApplyResult,
  makeSummary,
  type PlanningOpApplyResult,
  recordItemRestore,
} from '@/modules/planning-proposal/planning-ops-common.ts';

const FlowOp = {
  AddFlow: 'add_flow',
  UpdateFlow: 'update_flow',
  DeleteFlow: 'delete_flow',
  AddStep: 'add_step',
  UpdateLabel: 'update_label',
  AddEdge: 'add_edge',
  AddNote: 'add_note',
  DeleteItems: 'delete_items',
} as const;

const STEP_X_GAP = 220;
const STEP_Y_BASE = 140;

function nextStepPoint(doc: Y.Doc, flowId: string): { x: number; y: number } {
  const count = selectFlowCanvas(doc, flowId).steps.length;
  return { x: count * STEP_X_GAP, y: STEP_Y_BASE };
}

function recordFlowChildren(
  doc: Y.Doc,
  flowId: string,
  out: PlanningOpApplyResult,
): void {
  const items = doc.getMap<Y.Map<unknown>>(DocShare.Items);
  for (const [id, item] of items.entries()) {
    if (item.get('deleted') !== true && item.get('flow') === flowId) {
      recordItemRestore(doc, id, out.inverseOps);
    }
  }
  recordItemRestore(doc, flowId, out.inverseOps);
}

function recordFlowItemsAndEdges(
  doc: Y.Doc,
  itemIds: readonly string[],
  out: PlanningOpApplyResult,
): void {
  const targetSet = new Set(itemIds);
  const allIds = new Set(itemIds);
  const items = doc.getMap<Y.Map<unknown>>(DocShare.Items);
  for (const [id, item] of items.entries()) {
    if (
      item.get('deleted') !== true &&
      item.get('type') === FlowItemType.enum.flow_edge &&
      (targetSet.has(String(item.get('from'))) ||
        targetSet.has(String(item.get('to'))))
    ) {
      allIds.add(id);
    }
  }
  for (const id of allIds) {
    recordItemRestore(doc, id, out.inverseOps);
  }
}

function applyFlowStructureOp(
  doc: Y.Doc,
  op: FlowEditOp,
  out: PlanningOpApplyResult,
): boolean {
  switch (op.op) {
    case FlowOp.AddFlow: {
      const flowId = addFlow(doc);
      if (op.title) {
        updateFlowInfo(doc, flowId, { title: op.title });
      }
      out.createdIds.push(flowId);
      out.inverseOps.push({ kind: 'ydoc_item_delete', itemId: flowId });
      return true;
    }
    case FlowOp.UpdateFlow:
      recordItemRestore(doc, op.flowId, out.inverseOps);
      assertFound(
        updateFlowInfo(doc, op.flowId, {
          title: op.title,
          purpose: op.purpose,
          role: op.role,
          startCondition: op.startCondition,
        }),
        `흐름을 찾을 수 없습니다(${op.flowId}).`,
      );
      return true;
    case FlowOp.DeleteFlow:
      recordFlowChildren(doc, op.flowId, out);
      assertFound(
        deleteFlow(doc, op.flowId),
        `흐름을 찾을 수 없습니다(${op.flowId}).`,
      );
      return true;
    default:
      return false;
  }
}

function applyFlowAddItemOp(
  doc: Y.Doc,
  op: FlowEditOp,
  out: PlanningOpApplyResult,
): boolean {
  if (op.op === FlowOp.AddStep) {
    const id = addFlowStep(doc, {
      flowId: op.flowId,
      stepType: op.stepType,
      at: op.at ?? nextStepPoint(doc, op.flowId),
    });
    assertFound(id, `흐름을 찾을 수 없습니다(${op.flowId}).`);
    if (op.title !== undefined) {
      setFlowLabel(doc, id, op.title);
    }
    out.createdIds.push(id);
    out.inverseOps.push({ kind: 'ydoc_item_delete', itemId: id });
    return true;
  }
  if (op.op === FlowOp.AddEdge) {
    const id = addFlowEdge(doc, op.fromStepId, op.toStepId);
    assertFound(id, '같은 흐름의 서로 다른 단계만 연결할 수 있습니다.');
    if (op.label !== undefined) {
      setFlowLabel(doc, id, op.label);
    }
    out.createdIds.push(id);
    out.inverseOps.push({ kind: 'ydoc_item_delete', itemId: id });
    return true;
  }
  if (op.op === FlowOp.AddNote) {
    const id = addFlowNote(doc, {
      flowId: op.flowId,
      type: op.kind,
      at: op.at ?? nextStepPoint(doc, op.flowId),
      text: op.text,
    });
    assertFound(id, `흐름을 찾을 수 없습니다(${op.flowId}).`);
    out.createdIds.push(id);
    out.inverseOps.push({ kind: 'ydoc_item_delete', itemId: id });
    return true;
  }
  return false;
}

function applyFlowItemOp(
  doc: Y.Doc,
  op: FlowEditOp,
  out: PlanningOpApplyResult,
): void {
  if (applyFlowAddItemOp(doc, op, out)) {
    return;
  }
  if (op.op === FlowOp.UpdateLabel) {
    recordItemRestore(doc, op.itemId, out.inverseOps);
    assertFound(
      setFlowLabel(doc, op.itemId, op.label),
      `흐름 항목을 찾을 수 없습니다(${op.itemId}).`,
    );
  } else if (op.op === FlowOp.DeleteItems) {
    recordFlowItemsAndEdges(doc, op.itemIds, out);
    deleteFlowItems(doc, op.itemIds);
  }
}

export function applyFlowOps(
  doc: Y.Doc,
  ops: readonly FlowEditOp[],
): PlanningOpApplyResult {
  const out = createApplyResult();
  for (const op of ops) {
    if (!applyFlowStructureOp(doc, op, out)) {
      applyFlowItemOp(doc, op, out);
    }
  }
  return out;
}

export function flowTargetAnchorIds(ops: readonly FlowEditOp[]): string[] {
  const ids = new Set<string>();
  for (const op of ops) {
    if (op.op === FlowOp.UpdateFlow || op.op === FlowOp.DeleteFlow) {
      ids.add(op.flowId);
    } else if (op.op === FlowOp.UpdateLabel) {
      ids.add(op.itemId);
    } else if (op.op === FlowOp.DeleteItems) {
      for (const id of op.itemIds) {
        ids.add(id);
      }
    }
  }
  return [...ids];
}

const FLOW_SUMMARY_LABEL: {
  [K in FlowEditOp['op']]: (op: Extract<FlowEditOp, { op: K }>) => string;
} = {
  add_flow: (op) => `흐름 추가${op.title ? ` (${op.title})` : ''}`,
  update_flow: () => '흐름 정보 수정',
  delete_flow: () => '흐름 삭제',
  add_step: (op) =>
    `흐름 단계 추가${op.title ? ` (${op.title})` : ` (${op.stepType})`}`,
  update_label: () => '흐름 항목 텍스트 수정',
  add_edge: (op) => `흐름 연결선 추가${op.label ? ` (${op.label})` : ''}`,
  add_note: () => '흐름 메모/텍스트 추가',
  delete_items: (op) => `흐름 항목 ${op.itemIds.length}건 삭제`,
};

export function summarizeFlowOps(
  ops: readonly FlowEditOp[],
): DocumentProposalChangeSummary[] {
  return ops.map((op) => {
    const labelFn = FLOW_SUMMARY_LABEL[op.op] as (item: FlowEditOp) => string;
    return makeSummary(classifyPlanningOpKind(op.op), labelFn(op));
  });
}
