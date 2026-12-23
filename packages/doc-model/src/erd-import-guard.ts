import type { ErdView } from './erd-view.ts';

/** 항목 id → 칸들. 테이블은 컬럼을 뺀 칸만 */
const cellsById = ({ tables, relations }: ErdView) =>
  new Map<string, object>([
    ...tables.map(
      ({ columns: _columns, ...cells }) => [cells.id, cells] as const,
    ),
    ...tables.flatMap(({ columns }) =>
      columns.map((cells) => [cells.id, cells] as const),
    ),
    ...relations.map((cells) => [cells.id, cells] as const),
  ]);

function sameCells(before: object | undefined, after: object): boolean {
  const old = new Map<string, unknown>(Object.entries(before ?? {}));
  return Object.entries(after).every(([key, value]) => old.get(key) === value);
}

/** opened 뒤에 생기거나 칸이 바뀐 항목. 자리와 순서는 보지 않는다 */
export function changedSince(
  opened: ErdView,
  erd: ErdView,
): ReadonlySet<string> {
  const before = cellsById(opened);
  return new Set(
    [...cellsById(erd)]
      .filter(([id, cells]) => !sameCells(before.get(id), cells))
      .map(([id]) => id),
  );
}

/**
 * 바뀐 항목을 지키려면 함께 지우지 말아야 할 항목까지. 관계선이 바뀌면 두 끝 컬럼도, 컬럼이 바뀌면 그 테이블도 넣는다
 * (지우면 바뀐 것이 함께 사라진다)
 */
export function withOwners(
  edited: ReadonlySet<string>,
  erd: ErdView,
): ReadonlySet<string> {
  const changed = new Set(edited);
  for (const { id, from, to } of erd.relations) {
    if (changed.has(id)) {
      changed.add(from).add(to);
    }
  }
  for (const { id, columns } of erd.tables) {
    if (columns.some((column) => changed.has(column.id))) {
      changed.add(id);
    }
  }
  return changed;
}
