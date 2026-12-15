import type {
  PolicyRelationPair,
  PolicyRelationView,
} from '@polaris/doc-model';
import { PolicyRelationKind } from '@polaris/schema';
import type {
  CanvasConnection,
  CanvasEdgeView,
  CanvasSideHandles,
} from '@/editors/canvas';

const TABLE_HEAD_LEFT_SUFFIX = ':left';
const ROW_DROP_SUFFIX = ':drop';

/**
 * 표 머리 연결점 한 쌍(D11): 오른쪽 id는 표 id(= 노드 id), 왼쪽은 표 id + `:left`.
 * 표 관계선은 두 표의 가로 자리에 따라 상대 표를 향한 쪽을 쓴다
 */
export function tableHeadHandles(tableId: string): CanvasSideHandles {
  return { left: `${tableId}${TABLE_HEAD_LEFT_SUFFIX}`, right: tableId };
}

const isTableHead = (node: string, handle: string) =>
  handle === node || handle === tableHeadHandles(node).left;

/** 행 전체를 덮는 놓는 자리(결정 11)의 연결점 id: 행 id + `:drop`. 선 끝은 언제나 행 id다 */
export function rowDropHandle(rowId: string): string {
  return `${rowId}${ROW_DROP_SUFFIX}`;
}

const rowOfHandle = (handle: string) =>
  handle.endsWith(ROW_DROP_SUFFIX)
    ? handle.slice(0, -ROW_DROP_SUFFIX.length)
    : handle;

/**
 * 두 연결점 → 관계 쌍. 표 머리 연결점은 표(노드)를 가리키고 행 연결점 · 행 놓는 자리는 그 행을 가리킨다.
 * 표 머리 ↔ 행처럼 종류가 섞이면 null(POL-7)
 */
export function relationPairOf(
  connection: CanvasConnection,
): PolicyRelationPair | null {
  const { source, sourceHandle, target, targetHandle } = connection;
  if (sourceHandle === null || targetHandle === null) {
    return null;
  }
  const fromTable = isTableHead(source, sourceHandle);
  const toTable = isTableHead(target, targetHandle);
  if (fromTable !== toTable) {
    return null;
  }
  return fromTable
    ? { kind: PolicyRelationKind.enum.table, from: source, to: target }
    : {
        kind: PolicyRelationKind.enum.row,
        from: rowOfHandle(sourceHandle),
        to: rowOfHandle(targetHandle),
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
  const isTable = relation.kind === PolicyRelationKind.enum.table;
  return {
    id: relation.id,
    source: relation.from.table,
    sourceHandle: isTable
      ? tableHeadHandles(relation.from.id)
      : relation.from.id,
    target: relation.to.table,
    targetHandle: isTable ? tableHeadHandles(relation.to.id) : relation.to.id,
    label: relation.title,
    ...(relation.bend ? { bend: relation.bend } : {}),
    ...(relation.labelAt === undefined ? {} : { labelAt: relation.labelAt }),
  };
}
