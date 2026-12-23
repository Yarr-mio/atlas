import { ErdImportChangeKind, type ErdImportPlan } from '@polaris/doc-model';
import { ErdItemType } from '@polaris/schema';
import {
  type CanvasBox,
  type CanvasPoint,
  type CanvasSize,
  NODE_GAP,
} from '@/editors/canvas';
import { estimateTableSize } from '@/editors/erd/lib/erd-config';

const PARENT = 'parent';
const { table: TABLE, column: COLUMN } = ErdItemType.enum;

/** 가져오기로 새로 생기는 테이블의 어림 크기(id → 크기) */
export function newTableSizes({
  changes,
}: ErdImportPlan): ReadonlyMap<string, CanvasSize> {
  const counts = new Map<unknown, number>();
  for (const { type, cells } of changes) {
    if (type === COLUMN) {
      counts.set(cells[PARENT], (counts.get(cells[PARENT]) ?? 0) + 1);
    }
  }
  return new Map(
    changes
      .filter(
        ({ type, kind }) =>
          type === TABLE && kind === ErdImportChangeKind.Added,
      )
      .map(({ id }) => [id, estimateTableSize(counts.get(id) ?? 0)] as const),
  );
}

/** 새 테이블을 이미 있는 테이블들 아래에 바둑판으로 놓는다 */
export function layoutTables(
  sizes: ReadonlyMap<string, CanvasSize>,
  occupied: readonly CanvasBox[],
): ReadonlyMap<string, CanvasPoint> {
  const left =
    occupied.length === 0 ? 0 : Math.min(...occupied.map((b) => b.x));
  const bottom = occupied.reduce(
    (max, box) => Math.max(max, box.y + box.height + NODE_GAP),
    occupied.length === 0 ? 0 : -Infinity,
  );
  const perRow = Math.ceil(Math.sqrt(sizes.size));
  const spots = new Map<string, CanvasPoint>();
  let y = bottom;
  let x = left;
  let rowHeight = 0;
  let inRow = 0;
  for (const [id, { width, height }] of sizes) {
    if (inRow === perRow) {
      y += rowHeight + NODE_GAP;
      x = left;
      rowHeight = 0;
      inRow = 0;
    }
    spots.set(id, { x, y });
    x += width + NODE_GAP;
    rowHeight = Math.max(rowHeight, height);
    inRow += 1;
  }
  return spots;
}
