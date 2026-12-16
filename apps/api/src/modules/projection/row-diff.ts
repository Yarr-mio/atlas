import { hasChanges } from '@/modules/projection/has-changes.ts';

export interface RowDiff<Existing, Row> {
  created: Row[];
  changed: { id: string; row: Row }[];
  gone: Existing[];
}

/** 키 → 기존 행 */
export function rowsByKey<T>(
  rows: readonly T[],
  keyOf: (row: T) => string,
): Map<string, T> {
  return new Map(rows.map((row) => [keyOf(row), row]));
}

/** 투영할 행을 기존 행과 키로 맞춰 새로 넣을 것 · 고칠 것 · 사라진 것으로 나눈다. 지우는 방식은 부르는 쪽이 정한다 */
export function diffRows<
  Existing extends { id: string },
  Row extends Partial<Existing>,
>(
  before: ReadonlyMap<string, Existing>,
  rows: readonly Row[],
  keyOf: (row: Row) => string,
): RowDiff<Existing, Row> {
  const diff: RowDiff<Existing, Row> = { created: [], changed: [], gone: [] };
  const present = new Set<string>();
  for (const row of rows) {
    const key = keyOf(row);
    present.add(key);
    const old = before.get(key);
    if (!old) {
      diff.created.push(row);
    } else if (hasChanges(old, row)) {
      diff.changed.push({ id: old.id, row });
    }
  }
  for (const [key, old] of before) {
    if (!present.has(key)) {
      diff.gone.push(old);
    }
  }
  return diff;
}
