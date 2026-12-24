import {
  addScreenNode,
  deleteScreenNodes,
  moveScreenNode,
  type ScreenClick,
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
  collectDeleteClosure,
  snapshotStartFrames,
} from '@/modules/planning-proposal/planning-ops-screen-closure.ts';

const CanvasOp = {
  AddNode: 'add_node',
  UpdateNode: 'update_node',
  MoveNode: 'move_node',
  SetClickAction: 'set_click_action',
  SetStartScreen: 'set_start_screen',
  DeleteNodes: 'delete_nodes',
} as const;

export interface PendingCanvasClick {
  readonly nodeId: string;
  readonly action: ScreenClickAction;
  readonly target?: string;
  readonly targetRef?: string;
}
export interface ScreenCanvasBatchContext {
  readonly refMap: Map<string, string>;
  readonly pendingClicks: PendingCanvasClick[];
}
export const createCanvasBatchContext = (): ScreenCanvasBatchContext => ({
  refMap: new Map(),
  pendingClicks: [],
});

function resolveParent(
  op: Extract<ScreenCanvasEditOp, { op: typeof CanvasOp.AddNode }>,
  ctx: ScreenCanvasBatchContext,
): string | null {
  if (op.parentRef !== undefined) {
    const mapped = ctx.refMap.get(op.parentRef);
    assertFound(mapped, `parentRef를 찾을 수 없습니다(${op.parentRef}).`);
    return mapped;
  }
  return op.parent ?? null;
}

function toScreenClick(
  action: ScreenClickAction,
  target: string | undefined,
): ScreenClick {
  if (action === ScreenClickAction.enum.navigate) {
    assertFound(target, 'navigate 동작에는 이동 대상 프레임이 필요합니다.');
    return { action, target };
  }
  return { action };
}

function applyAddNode(
  doc: Y.Doc,
  op: Extract<ScreenCanvasEditOp, { op: typeof CanvasOp.AddNode }>,
  out: PlanningOpApplyResult,
  ctx: ScreenCanvasBatchContext,
): void {
  const parent = resolveParent(op, ctx);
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
  if (op.design && Object.keys(op.design).length > 0) {
    assertFound(
      updateScreenNode(doc, id, op.design),
      `캔버스 디자인 속성을 적용하지 못했습니다(${id}).`,
    );
  }
  if (op.start === true) {
    snapshotStartFrames(doc, out);
    assertFound(
      setStartScreen(doc, id),
      `최상위 프레임만 시작 화면으로 지정할 수 있습니다(${id}).`,
    );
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
  recordItemRestore(doc, op.nodeId, out.inverseOps);
  if (op.rect) {
    assertFound(
      setScreenNodeRect(doc, op.nodeId, op.rect),
      `캔버스 노드를 찾을 수 없습니다(${op.nodeId}).`,
    );
  }
  if (op.patch && Object.keys(op.patch).length > 0) {
    assertFound(
      updateScreenNode(doc, op.nodeId, op.patch),
      `캔버스 노드를 찾을 수 없습니다(${op.nodeId}).`,
    );
  }
}

function applyMoveNode(
  doc: Y.Doc,
  op: Extract<ScreenCanvasEditOp, { op: typeof CanvasOp.MoveNode }>,
  out: PlanningOpApplyResult,
): void {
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
  snapshotStartFrames(doc, out);
  if (op.frameId !== null) {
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
  const closure = collectDeleteClosure(doc, op.nodeIds);
  for (const id of closure) {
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
