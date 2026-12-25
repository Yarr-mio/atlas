import type { ScreenEditOp } from '@polaris/schema';
import * as Y from 'yjs';
import { AppError } from '@/common/errors/app-error.ts';
import { createApplyResult } from '@/modules/planning-proposal/planning-ops-common.ts';
import { createCanvasBatchContext } from '@/modules/planning-proposal/planning-ops-screen-canvas.ts';
import { collectDeleteClosure } from '@/modules/planning-proposal/planning-ops-screen-closure.ts';
import { applyScreenSpecOp } from '@/modules/planning-proposal/planning-ops-screens.ts';

const DELETE_NODES = 'delete_nodes' satisfies ScreenEditOp['op'];

/** delete_nodes마다 지워질 노드 수(하위 · 설명 포함) */
export type ScreenDeleteTotals = ReadonlyMap<ScreenEditOp, number>;

/** 요약만 만들므로, 이미 처리됐거나 대상이 사라져 적용할 수 없는 연산은 건너뛴다 */
function applyIfPossible(apply: () => void): void {
  try {
    apply();
  } catch (error) {
    if (!(error instanceof AppError)) {
      throw error;
    }
  }
}

/** 문서 사본에 연산을 차례로 적용하며 센다. 앞선 연산이 옮기거나 지운 노드가 반영된다(#440) */
export function screenDeleteTotals(
  doc: Y.Doc,
  ops: readonly ScreenEditOp[],
): ScreenDeleteTotals {
  const totals = new Map<ScreenEditOp, number>();
  if (!ops.some((op) => op.op === DELETE_NODES)) {
    return totals;
  }
  const copy = new Y.Doc();
  try {
    Y.applyUpdate(copy, Y.encodeStateAsUpdate(doc));
    const out = createApplyResult();
    const ctx = createCanvasBatchContext();
    for (const op of ops) {
      if (op.op === DELETE_NODES) {
        totals.set(op, collectDeleteClosure(copy, op.nodeIds).size);
      }
      applyIfPossible(() => applyScreenSpecOp(copy, op, out, ctx));
    }
    return totals;
  } finally {
    copy.destroy();
  }
}
