import {
  ErdImportChangeKind,
  type ErdImportPlan,
  type ErdView,
} from '@polaris/doc-model';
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

const { Added, Deleted } = ErdImportChangeKind;

/** 가져온 뒤 남아 있을 테이블의 크기(id → 크기). 컬럼이 늘어난 테이블은 늘어난 높이다 */
export function tableSizesAfter(
  { tables }: ErdView,
  { changes }: ErdImportPlan,
): ReadonlyMap<string, CanvasSize> {
  const counts = new Map(tables.map(({ id, columns }) => [id, columns.length]));
  const tableOf = new Map(
    tables.flatMap(({ id, columns }) =>
      columns.map((column) => [column.id, id] as const),
    ),
  );
  const count = (id: string, step: number) =>
    counts.set(id, (counts.get(id) ?? 0) + step);
  for (const { kind, type, id, cells } of changes) {
    if (type === TABLE && kind === Added) {
      count(id, 0);
    } else if (type === COLUMN && kind === Added) {
      count(String(cells[PARENT]), 1);
    } else if (type === COLUMN && kind === Deleted) {
      count(tableOf.get(id) ?? '', -1);
    }
  }
  const gone = new Set(
    changes.filter(({ kind }) => kind === Deleted).map(({ id }) => id),
  );
  return new Map(
    [...counts]
      .filter(([id]) => id !== '' && !gone.has(id))
      .map(([id, columns]) => [id, estimateTableSize(columns)]),
  );
}

/** 새 테이블을 이미 있는 테이블들 아래에 바둑판으로 놓는다 */
export function layoutTables(
  sizes: ReadonlyMap<string, CanvasSize>,
  occupied: readonly CanvasBox[],
): ReadonlyMap<string, CanvasPoint> {
  const left = occupied.reduce(
    (min, box) => Math.min(min, box.x),
    occupied.length === 0 ? 0 : Infinity,
  );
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
