import type {
  PolicyRelationPair,
  PolicyRelationView,
} from '@polaris/doc-model';
import { PolicyRelationKind } from '@polaris/schema';
import type { CanvasConnection, CanvasEdgeView } from '@/editors/canvas';

/**
 * 두 연결점 → 관계 쌍. 표 머리 연결점 id는 표 id(= 노드 id)이고 행 연결점 id는 행 id다.
 * 표 머리 ↔ 행처럼 종류가 섞이면 null(POL-7)
 */
export function relationPairOf(
  connection: CanvasConnection,
): PolicyRelationPair | null {
  const { source, sourceHandle, target, targetHandle } = connection;
  if (sourceHandle === null || targetHandle === null) {
    return null;
  }
  const fromTable = sourceHandle === source;
  const toTable = targetHandle === target;
  if (fromTable !== toTable) {
    return null;
  }
  return {
    kind: fromTable
      ? PolicyRelationKind.enum.table
      : PolicyRelationKind.enum.row,
    from: sourceHandle,
    to: targetHandle,
  };
}

/**
 * 끝 하나를 옮긴 다시 잇기 → 새 두 끝. 그대로 남은 끝을 찾아 방향(시작 · 도착)을 지킨다
 */
export function reconnectedEnds(
  relation: PolicyRelationView,
  pair: PolicyRelationPair,
): { from: string; to: string } | null {
  if (pair.kind !== relation.kind) {
    return null;
  }
  const ends = [pair.from, pair.to];
  if (ends.includes(relation.from.id)) {
    const other = ends.find((id) => id !== relation.from.id);
    return other === undefined ? null : { from: relation.from.id, to: other };
  }
  if (ends.includes(relation.to.id)) {
    const other = ends.find((id) => id !== relation.to.id);
    return other === undefined ? null : { from: other, to: relation.to.id };
  }
  return null;
}

/** 관계선 → 캔버스 선. 선은 표 카드(노드) 사이에 긋고 끝은 표 머리 · 행 연결점이다 */
export function relationEdge(relation: PolicyRelationView): CanvasEdgeView {
  return {
    id: relation.id,
    source: relation.from.table,
    sourceHandle: relation.from.id,
    target: relation.to.table,
    targetHandle: relation.to.id,
    label: relation.title,
    ...(relation.bend ? { bend: relation.bend } : {}),
    ...(relation.labelAt === undefined ? {} : { labelAt: relation.labelAt }),
  };
}
