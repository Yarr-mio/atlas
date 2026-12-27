import {
  addAcceptance,
  addFeatureSpec,
  addScreenDescription,
  addScreenState,
  deleteAcceptance,
  deleteScreenDescription,
  deleteScreenState,
  updateAcceptance,
  updateFeatureSpec,
  updateScreenDescription,
  updateScreenState,
} from '@polaris/doc-model';
import {
  classifyPlanningOpKind,
  type DocumentProposalChangeSummary,
  ProposalOpKind,
  type ScreenEditOp,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  assertFound,
  createApplyResult,
  makeSummary,
  type PlanningOpApplyResult,
  recordItemRestore,
} from '@/modules/planning-proposal/planning-ops-common.ts';
import {
  applyScreenCanvasOp,
  createCanvasBatchContext,
  flushPendingCanvasClicks,
  type ScreenCanvasBatchContext,
} from '@/modules/planning-proposal/planning-ops-screen-canvas.ts';

const ScreenOp = {
  AddDescription: 'add_description',
  UpdateDescription: 'update_description',
  DeleteDescription: 'delete_description',
  AddState: 'add_state',
  UpdateState: 'update_state',
  DeleteState: 'delete_state',
  AddFeature: 'add_feature',
  UpdateFeature: 'update_feature',
  AddAcceptance: 'add_acceptance',
  UpdateAcceptance: 'update_acceptance',
  DeleteAcceptance: 'delete_acceptance',
} as const;

function applyDescriptionOp(
  doc: Y.Doc,
  op: ScreenEditOp,
  out: PlanningOpApplyResult,
): boolean {
  if (op.op === ScreenOp.AddDescription) {
    const id = addScreenDescription(doc, op.targetNodeId, {
      title: op.title,
      body: op.body,
    });
    assertFound(id, `화면 노드를 찾을 수 없습니다(${op.targetNodeId}).`);
    out.createdIds.push(id);
    out.inverseOps.push({ kind: 'ydoc_item_delete', itemId: id });
    return true;
  }
  if (op.op === ScreenOp.UpdateDescription) {
    recordItemRestore(doc, op.descriptionId, out.inverseOps);
    assertFound(
      updateScreenDescription(doc, op.descriptionId, {
        title: op.title,
        body: op.body,
      }),
      `디스크립션을 찾을 수 없습니다(${op.descriptionId}).`,
    );
    return true;
  }
  if (op.op === ScreenOp.DeleteDescription) {
    recordItemRestore(doc, op.descriptionId, out.inverseOps);
    assertFound(
      deleteScreenDescription(doc, op.descriptionId),
      `디스크립션을 찾을 수 없습니다(${op.descriptionId}).`,
    );
    return true;
  }
  return false;
}

function applyStateOp(
  doc: Y.Doc,
  op: ScreenEditOp,
  out: PlanningOpApplyResult,
): boolean {
  if (op.op === ScreenOp.AddState) {
    const id = addScreenState(doc, op.ownerNodeId, {
      name: op.name,
      kind: op.kind,
    });
    assertFound(id, `화면 노드를 찾을 수 없습니다(${op.ownerNodeId}).`);
    out.createdIds.push(id);
    out.inverseOps.push({ kind: 'ydoc_item_delete', itemId: id });
    return true;
  }
  if (op.op === ScreenOp.UpdateState) {
    recordItemRestore(doc, op.stateId, out.inverseOps);
    assertFound(
      updateScreenState(doc, op.stateId, { name: op.name, kind: op.kind }),
      `화면 상태를 찾을 수 없습니다(${op.stateId}).`,
    );
    return true;
  }
  if (op.op === ScreenOp.DeleteState) {
    recordItemRestore(doc, op.stateId, out.inverseOps);
    assertFound(
      deleteScreenState(doc, op.stateId),
      `화면 상태를 찾을 수 없습니다(${op.stateId}).`,
    );
    return true;
  }
  return false;
}

function applyFeatureAndAcceptanceOp(
  doc: Y.Doc,
  op: ScreenEditOp,
  out: PlanningOpApplyResult,
): void {
  switch (op.op) {
    case ScreenOp.AddFeature: {
      const id = addFeatureSpec(doc, op.targetId, op.fields);
      assertFound(id, `대상 항목을 찾을 수 없습니다(${op.targetId}).`);
      out.createdIds.push(id);
      out.inverseOps.push({ kind: 'ydoc_item_delete', itemId: id });
      break;
    }
    case ScreenOp.UpdateFeature:
      recordItemRestore(doc, op.featureId, out.inverseOps);
      assertFound(
        updateFeatureSpec(doc, op.featureId, op.fields),
        `기능 명세를 찾을 수 없습니다(${op.featureId}).`,
      );
      break;
    case ScreenOp.AddAcceptance: {
      const id = addAcceptance(doc, op.featureId, op.fields);
      assertFound(id, `기능 명세를 찾을 수 없습니다(${op.featureId}).`);
      out.createdIds.push(id);
      out.inverseOps.push({ kind: 'ydoc_item_delete', itemId: id });
      break;
    }
    case ScreenOp.UpdateAcceptance:
      recordItemRestore(doc, op.acceptanceId, out.inverseOps);
      assertFound(
        updateAcceptance(doc, op.acceptanceId, op.fields),
        `인수 기준을 찾을 수 없습니다(${op.acceptanceId}).`,
      );
      break;
    case ScreenOp.DeleteAcceptance:
      recordItemRestore(doc, op.acceptanceId, out.inverseOps);
      assertFound(
        deleteAcceptance(doc, op.acceptanceId),
        `인수 기준을 찾을 수 없습니다(${op.acceptanceId}).`,
      );
      break;
  }
}

/** 연산 하나를 적용한다. 클릭 전환은 flushPendingCanvasClicks에서 한꺼번에 잇는다 */
export function applyScreenSpecOp(
  doc: Y.Doc,
  op: ScreenEditOp,
  out: PlanningOpApplyResult,
  ctx: ScreenCanvasBatchContext,
): void {
  if (
    !applyScreenCanvasOp(doc, op, out, ctx) &&
    !applyDescriptionOp(doc, op, out) &&
    !applyStateOp(doc, op, out)
  ) {
    applyFeatureAndAcceptanceOp(doc, op, out);
  }
}

/** 화면 명세 텍스트 · 핀 · 연결 명세 및 캔버스 도형 · 레이아웃을 수정한다(W14-05 · W14-08) */
export function applyScreenSpecOps(
  doc: Y.Doc,
  ops: readonly ScreenEditOp[],
): PlanningOpApplyResult {
  const out = createApplyResult();
  const canvasCtx = createCanvasBatchContext();
  for (const op of ops) {
    applyScreenSpecOp(doc, op, out, canvasCtx);
  }
  flushPendingCanvasClicks(doc, canvasCtx);
  return out;
}

const CanvasTargetOp = {
  AddNode: 'add_node',
  UpdateNode: 'update_node',
  MoveNode: 'move_node',
  SetClickAction: 'set_click_action',
  SetStartScreen: 'set_start_screen',
  DeleteNodes: 'delete_nodes',
} as const;

function collectCanvasTargets(op: ScreenEditOp, ids: Set<string>): void {
  if (
    op.op === CanvasTargetOp.UpdateNode ||
    op.op === CanvasTargetOp.MoveNode ||
    op.op === CanvasTargetOp.SetClickAction
  ) {
    ids.add(op.nodeId);
  } else if (op.op === CanvasTargetOp.SetStartScreen && op.frameId !== null) {
    ids.add(op.frameId);
  } else if (op.op === CanvasTargetOp.DeleteNodes) {
    for (const id of op.nodeIds) {
      ids.add(id);
    }
  }
}

export function screenSpecTargetAnchorIds(
  ops: readonly ScreenEditOp[],
): string[] {
  const ids = new Set<string>();
  for (const op of ops) {
    if (
      op.op === ScreenOp.UpdateDescription ||
      op.op === ScreenOp.DeleteDescription
    ) {
      ids.add(op.descriptionId);
    } else if (
      op.op === ScreenOp.UpdateState ||
      op.op === ScreenOp.DeleteState
    ) {
      ids.add(op.stateId);
    } else if (op.op === ScreenOp.UpdateFeature) {
      ids.add(op.featureId);
    } else if (
      op.op === ScreenOp.UpdateAcceptance ||
      op.op === ScreenOp.DeleteAcceptance
    ) {
      ids.add(op.acceptanceId);
    } else {
      collectCanvasTargets(op, ids);
    }
  }
  return [...ids];
}

const SCREEN_SUMMARY_LABEL: {
  [K in ScreenEditOp['op']]: (op: Extract<ScreenEditOp, { op: K }>) => string;
} = {
  add_description: (op) => `디스크립션 추가 (${op.title})`,
  update_description: () => '디스크립션 수정',
  delete_description: () => '디스크립션 삭제',
  add_state: (op) => `화면 상태 추가 (${op.name})`,
  update_state: () => '화면 상태 수정',
  delete_state: () => '화면 상태 삭제',
  add_feature: (op) =>
    `기능 명세 추가${op.fields.name ? ` (${op.fields.name})` : ''}`,
  update_feature: () => '기능 명세 수정',
  add_acceptance: () => '인수 기준 추가',
  update_acceptance: () => '인수 기준 수정',
  delete_acceptance: () => '인수 기준 삭제',
  add_node: (op) => `캔버스 노드 추가 (${op.type})`,
  update_node: () => '캔버스 노드 수정',
  move_node: () => '캔버스 노드 이동',
  set_click_action: () => '클릭 동작 설정',
  set_start_screen: () => '시작 화면 설정',
  delete_nodes: (op) => `캔버스 노드 ${op.nodeIds.length}건 삭제`,
};

export function summarizeScreenSpecOps(
  ops: readonly ScreenEditOp[],
): DocumentProposalChangeSummary[] {
  return ops.map((op) => {
    const labelFn = SCREEN_SUMMARY_LABEL[op.op] as (
      item: ScreenEditOp,
    ) => string;
    const isStartAdd = op.op === CanvasTargetOp.AddNode && op.start === true;
    return makeSummary(
      isStartAdd ? ProposalOpKind.enum.edit : classifyPlanningOpKind(op.op),
      labelFn(op),
    );
  });
}
