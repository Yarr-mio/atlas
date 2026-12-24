import {
  addScreenNode,
  deleteScreenNodes,
  moveScreenNode,
  setScreenClickAction,
  setScreenNodeParent,
  setScreenNodeRect,
  setStartScreen,
  updateScreenNode,
} from '@polaris/doc-model';
import {
  type ScreenCanvasEditOp,
  ScreenClickAction,
  type ScreenEditOp,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  assertFound,
  type PlanningOpApplyResult,
  recordItemRestore,
} from '@/modules/planning-proposal/planning-ops-common.ts';
import {
  assertTopLevelFrame,
  canvasBadRequest,
  createCanvasBatchContext,
  getLiveScreenItem,
  resolveCanvasParent,
  runCanvasValidation,
  scaledStrokePoints,
  type ScreenCanvasBatchContext,
  toScreenClick,
} from '@/modules/planning-proposal/planning-ops-screen-canvas-helpers.ts';
import {
  collectDeleteClosure,
  currentStartFrameId,
  snapshotStartFrames,
} from '@/modules/planning-proposal/planning-ops-screen-closure.ts';

export { createCanvasBatchContext, type ScreenCanvasBatchContext };

const CanvasOp = {
  AddNode: 'add_node',
  UpdateNode: 'update_node',
  MoveNode: 'move_node',
  SetClickAction: 'set_click_action',
  SetStartScreen: 'set_start_screen',
  DeleteNodes: 'delete_nodes',
} as const;

type AddNodeOp = Extract<ScreenCanvasEditOp, { op: typeof CanvasOp.AddNode }>;

function validateAddNodePreconditions(
  op: AddNodeOp,
  ctx: ScreenCanvasBatchContext,
): string | null {
  if (op.ref !== undefined && ctx.refMap.has(op.ref)) {
    throw canvasBadRequest(`중복된 ref입니다(${op.ref}).`);
  }
  if (op.clickTarget !== undefined && op.clickTargetRef !== undefined) {
    throw canvasBadRequest(
      'clickTarget과 clickTargetRef는 함께 지정할 수 없습니다.',
    );
  }
  const parent = resolveCanvasParent(op, ctx);
  if (op.start === true && parent !== null) {
    throw canvasBadRequest('최상위 프레임만 시작 화면으로 지정할 수 있습니다.');
  }
  return parent;
}

function finalizeAddedNode(
  doc: Y.Doc,
  id: string,
  op: AddNodeOp,
  state: { out: PlanningOpApplyResult; ctx: ScreenCanvasBatchContext },
): void {
  const { out, ctx } = state;
  if (op.design && Object.keys(op.design).length > 0) {
    runCanvasValidation(
      () => updateScreenNode(doc, id, op.design!),
      `캔버스 디자인 속성을 적용하지 못했습니다(${id}).`,
    );
  }
  if (op.start === true) {
    assertTopLevelFrame(doc, id);
    snapshotStartFrames(doc, out);
    assertFound(setStartScreen(doc, id), `시작 화면 지정 실패(${id}).`);
  }
  if (op.clickAction && op.clickAction !== ScreenClickAction.enum.none) {
    ctx.pendingClicks.push({
      nodeId: id,
      action: op.clickAction,
      target: op.clickTarget,
      targetRef: op.clickTargetRef,
    });
  }
}

function applyAddNode(
  doc: Y.Doc,
  op: AddNodeOp,
  out: PlanningOpApplyResult,
  ctx: ScreenCanvasBatchContext,
): void {
  const parent = validateAddNodePreconditions(op, ctx);
  const id = addScreenNode(doc, {
    type: op.type,
    parent,
    rect: op.rect,
    name: op.name,
    text: op.text,
    points: op.points,
    asset: op.asset,
    screenId: op.screenId,
    screenPath: op.screenPath,
  });
  assertFound(id, `부모 캔버스 노드를 찾을 수 없습니다(${parent ?? 'root'}).`);
  if (op.ref !== undefined) {
    ctx.refMap.set(op.ref, id);
  }
  out.createdIds.push(id);
  out.inverseOps.push({ kind: 'ydoc_item_delete', itemId: id });
  finalizeAddedNode(doc, id, op, { out, ctx });
}

export function flushPendingCanvasClicks(
  doc: Y.Doc,
  ctx: ScreenCanvasBatchContext,
): void {
  for (const pending of ctx.pendingClicks) {
    const resolvedTarget =
      pending.targetRef !== undefined
        ? ctx.refMap.get(pending.targetRef)
        : pending.target;
    if (pending.targetRef !== undefined) {
      assertFound(
        resolvedTarget,
        `clickTargetRef를 찾을 수 없습니다(${pending.targetRef}).`,
      );
    }
    const click = toScreenClick(pending.action, resolvedTarget);
    assertFound(
      setScreenClickAction(doc, pending.nodeId, click),
      `클릭 동작을 설정할 수 없습니다(${pending.nodeId}).`,
    );
  }
}

function applyUpdateNode(
  doc: Y.Doc,
  op: Extract<ScreenCanvasEditOp, { op: typeof CanvasOp.UpdateNode }>,
  out: PlanningOpApplyResult,
): void {
  const item = getLiveScreenItem(doc, op.nodeId);
  assertFound(item, `캔버스 노드를 찾을 수 없습니다(${op.nodeId}).`);
  const scaledPoints =
    op.rect && op.patch?.points === undefined
      ? scaledStrokePoints(item, op.rect)
      : undefined;
  recordItemRestore(doc, op.nodeId, out.inverseOps);
  if (op.rect) {
    runCanvasValidation(
      () => setScreenNodeRect(doc, op.nodeId, op.rect!),
      `캔버스 노드를 찾을 수 없습니다(${op.nodeId}).`,
    );
  }
  const mergedPatch = scaledPoints
    ? { ...(op.patch ?? {}), points: scaledPoints }
    : op.patch;
  if (mergedPatch && Object.keys(mergedPatch).length > 0) {
    runCanvasValidation(
      () => updateScreenNode(doc, op.nodeId, mergedPatch),
      `캔버스 노드를 찾을 수 없습니다(${op.nodeId}).`,
    );
  }
}

function applyMoveNode(
  doc: Y.Doc,
  op: Extract<ScreenCanvasEditOp, { op: typeof CanvasOp.MoveNode }>,
  out: PlanningOpApplyResult,
): void {
  assertFound(
    getLiveScreenItem(doc, op.nodeId),
    `캔버스 노드를 찾을 수 없습니다(${op.nodeId}).`,
  );
  recordItemRestore(doc, op.nodeId, out.inverseOps);
  const moved =
    op.index !== undefined
      ? moveScreenNode(doc, op.nodeId, { parent: op.parent, index: op.index })
      : setScreenNodeParent(doc, op.nodeId, op.parent);
  assertFound(moved, `캔버스 노드를 이동할 수 없습니다(${op.nodeId}).`);
}

function applySetStartScreen(
  doc: Y.Doc,
  op: Extract<ScreenCanvasEditOp, { op: typeof CanvasOp.SetStartScreen }>,
  out: PlanningOpApplyResult,
): void {
  if (op.frameId !== null) {
    assertTopLevelFrame(doc, op.frameId);
  }
  const prevStart = currentStartFrameId(doc);
  snapshotStartFrames(doc, out);
  if (op.frameId !== null && op.frameId !== prevStart) {
    recordItemRestore(doc, op.frameId, out.inverseOps);
  }
  assertFound(
    setStartScreen(doc, op.frameId),
    `시작 화면 프레임을 찾을 수 없습니다(${op.frameId ?? 'null'}).`,
  );
}

function applyDeleteNodes(
  doc: Y.Doc,
  op: Extract<ScreenCanvasEditOp, { op: typeof CanvasOp.DeleteNodes }>,
  out: PlanningOpApplyResult,
): void {
  const missing = op.nodeIds.filter((id) => !getLiveScreenItem(doc, id));
  if (missing.length > 0) {
    throw canvasBadRequest(
      `삭제할 캔버스 노드를 찾을 수 없습니다: ${missing.join(', ')}`,
    );
  }
  for (const id of collectDeleteClosure(doc, op.nodeIds)) {
    recordItemRestore(doc, id, out.inverseOps);
  }
  assertFound(
    deleteScreenNodes(doc, op.nodeIds) > 0,
    '삭제할 캔버스 노드를 찾을 수 없습니다.',
  );
}

/** 화면 설계 캔버스 도형 · 레이아웃 · 클릭 전환 ops를 적용한다(W14-08) */
export function applyScreenCanvasOp(
  doc: Y.Doc,
  op: ScreenEditOp,
  out: PlanningOpApplyResult,
  ctx: ScreenCanvasBatchContext,
): boolean {
  switch (op.op) {
    case CanvasOp.AddNode:
      applyAddNode(doc, op, out, ctx);
      return true;
    case CanvasOp.UpdateNode:
      applyUpdateNode(doc, op, out);
      return true;
    case CanvasOp.MoveNode:
      applyMoveNode(doc, op, out);
      return true;
    case CanvasOp.SetClickAction: {
      assertFound(
        getLiveScreenItem(doc, op.nodeId),
        `캔버스 노드를 찾을 수 없습니다(${op.nodeId}).`,
      );
      recordItemRestore(doc, op.nodeId, out.inverseOps);
      const click = toScreenClick(op.action, op.target);
      assertFound(
        setScreenClickAction(doc, op.nodeId, click),
        `클릭 동작을 설정할 수 없습니다(${op.nodeId}).`,
      );
      return true;
    }
    case CanvasOp.SetStartScreen:
      applySetStartScreen(doc, op, out);
      return true;
    case CanvasOp.DeleteNodes:
      applyDeleteNodes(doc, op, out);
      return true;
    default:
      return false;
  }
}
