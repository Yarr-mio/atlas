import {
  QaTcColumnKind as QaTcStoredColumnKind,
  type QaTcSheet,
} from '@polaris/schema';

export interface QaTcPoint {
  row: number;
  col: number;
}

export interface QaTcRange {
  anchor: QaTcPoint;
  focus: QaTcPoint;
}

export const QaTcColumnKind = {
  name: 'name',
  cell: 'cell',
  result: 'result',
  envResult: 'env_result',
  note: 'note',
} as const;

export type QaTcColumnKind =
  (typeof QaTcColumnKind)[keyof typeof QaTcColumnKind];

export interface QaTcGridColumn {
  kind: QaTcColumnKind;
  columnId: string | null;
}

/** 환경별 결과 열이 있고 기존 결과가 모두 비었으면 기존 결과 열 숨김 */
export function hidesQaTcResult(sheet: QaTcSheet): boolean {
  return (
    sheet.columns.some(
      (column) => column.kind === QaTcStoredColumnKind.envResult,
    ) && sheet.rows.every((row) => row.result === null)
  );
}

export function gridColumns(sheet: QaTcSheet): QaTcGridColumn[] {
  return [
    { kind: QaTcColumnKind.name, columnId: null },
    ...sheet.columns.map((column) => ({
      kind:
        column.kind === QaTcStoredColumnKind.envResult
          ? QaTcColumnKind.envResult
          : QaTcColumnKind.cell,
      columnId: column.id,
    })),
    ...(hidesQaTcResult(sheet)
      ? []
      : [{ kind: QaTcColumnKind.result, columnId: null }]),
    { kind: QaTcColumnKind.note, columnId: null },
  ];
}

export function rangeBounds(range: QaTcRange) {
  return {
    top: Math.min(range.anchor.row, range.focus.row),
    bottom: Math.max(range.anchor.row, range.focus.row),
    left: Math.min(range.anchor.col, range.focus.col),
    right: Math.max(range.anchor.col, range.focus.col),
  };
}

export function containsPoint(range: QaTcRange | null, point: QaTcPoint) {
  if (!range) {
    return false;
  }
  const bounds = rangeBounds(range);
  return (
    point.row >= bounds.top &&
    point.row <= bounds.bottom &&
    point.col >= bounds.left &&
    point.col <= bounds.right
  );
}

export function clampPoint(
  point: QaTcPoint,
  rows: number,
  cols: number,
): QaTcPoint {
  return {
    row: Math.max(0, Math.min(rows - 1, point.row)),
    col: Math.max(0, Math.min(cols - 1, point.col)),
  };
}

const MOVES: Record<string, QaTcPoint> = {
  ArrowUp: { row: -1, col: 0 },
  ArrowDown: { row: 1, col: 0 },
  ArrowLeft: { row: 0, col: -1 },
  ArrowRight: { row: 0, col: 1 },
};

export function arrowMove(key: string): QaTcPoint | null {
  return MOVES[key] ?? null;
}

export function singleRange(point: QaTcPoint): QaTcRange {
  return { anchor: point, focus: point };
}

export function rangePoints(range: QaTcRange): QaTcPoint[] {
  const bounds = rangeBounds(range);
  const points: QaTcPoint[] = [];
  for (let row = bounds.top; row <= bounds.bottom; row += 1) {
    for (let col = bounds.left; col <= bounds.right; col += 1) {
      points.push({ row, col });
    }
  }
  return points;
}

/** 끝 번호가 있으면 늘리고 없으면 같은 값 */
export function incrementedName(name: string, offset: number): string {
  const match = /^(.*?)(\d+)$/u.exec(name);
  if (!match || offset === 0) {
    return name;
  }
  const digits = match.at(-1) ?? '';
  const next = String(Number(digits) + offset);
  return `${match.at(1) ?? ''}${next.padStart(digits.length, '0')}`;
}
