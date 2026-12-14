import {
  FR_CODE_DIGITS,
  FR_CODE_PREFIX,
  PRD_TABLE_COLUMNS,
  PRD_TABLE_ROW_TYPE,
  type PrdColumn,
  type PrdTableColumn,
  PrdTableKey,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { deleteItem, insertItem, liveItem, updateItem } from './commands.ts';
import { type ItemView, selectItems } from './selectors.ts';

/** 표 행 항목의 종류 칸 */
const ROW_TYPE_KEY = 'type';

export interface PrdRowView<T extends PrdTableKey = PrdTableKey> {
  readonly id: string;
  readonly cells: Readonly<Record<PrdTableColumn<T>, string>>;
}

function rowsOf(items: readonly ItemView[], table: PrdTableKey): ItemView[] {
  return items.filter(
    (item) => item.fields[ROW_TYPE_KEY] === PRD_TABLE_ROW_TYPE[table],
  );
}

function toRow<T extends PrdTableKey>(item: ItemView, table: T): PrdRowView<T> {
  const cells = Object.fromEntries(
    PRD_TABLE_COLUMNS[table].map((column) => {
      const value = item.fields[column];
      return [column, typeof value === 'string' ? value : ''];
    }),
  ) as Record<PrdTableColumn<T>, string>;
  return { id: item.id, cells };
}

/** 표 하나의 살아 있는 행을 순서대로(PRD-9) */
export function selectPrdTable<T extends PrdTableKey>(
  doc: Y.Doc,
  table: T,
): PrdRowView<T>[] {
  return rowsOf(selectItems(doc), table).map((item) => toRow(item, table));
}

const FR_CODE_PATTERN = new RegExp(`^${FR_CODE_PREFIX}(\\d+)$`);

/** `FR-01`부터 아직 쓰지 않은 가장 작은 번호(PRD-8). 지운 행의 번호는 다시 쓸 수 있다 */
export function nextFrCode(codes: Iterable<string>): string {
  const used = new Set<number>();
  for (const code of codes) {
    const digits = FR_CODE_PATTERN.exec(code.trim())?.[1];
    if (digits !== undefined) {
      used.add(Number(digits));
    }
  }
  let next = 1;
  while (used.has(next)) {
    next += 1;
  }
  return `${FR_CODE_PREFIX}${String(next).padStart(FR_CODE_DIGITS, '0')}`;
}

function emptyCells(table: PrdTableKey): Record<string, string> {
  return Object.fromEntries(
    PRD_TABLE_COLUMNS[table].map((column) => [column, '']),
  );
}

/**
 * 표 끝에 빈 행을 더하고 그 id를 돌려준다(PRD-8). 요구사항 행은 다음 FR 번호를 붙인다
 */
export function addPrdRow(
  doc: Y.Doc,
  table: PrdTableKey,
  origin?: unknown,
  newId: () => string = () => crypto.randomUUID(),
): string {
  const id = newId();
  const fields: Record<string, string> = {
    ...emptyCells(table),
    [ROW_TYPE_KEY]: PRD_TABLE_ROW_TYPE[table],
  };
  if (table === PrdTableKey.enum.functional) {
    fields.code = nextFrCode(
      selectPrdTable(doc, PrdTableKey.enum.functional).map(
        (row) => row.cells.code,
      ),
    );
  }
  insertItem(doc, { id, fields }, origin);
  return id;
}

function tableOfRow(doc: Y.Doc, rowId: string): PrdTableKey | undefined {
  const type = liveItem(doc, rowId)?.get(ROW_TYPE_KEY);
  return PrdTableKey.options.find(
    (table) => PRD_TABLE_ROW_TYPE[table] === type,
  );
}

/** 표 칸 하나의 자리 */
export interface PrdCellRef {
  readonly rowId: string;
  readonly column: PrdColumn;
}

/** 표 칸 하나를 고친다(PRD-9). 없는 행이거나 그 표의 칸이 아니면 false */
export function setPrdCell(
  doc: Y.Doc,
  { rowId, column }: PrdCellRef,
  value: string,
  origin?: unknown,
): boolean {
  const table = tableOfRow(doc, rowId);
  const columns: readonly string[] = table ? PRD_TABLE_COLUMNS[table] : [];
  if (!columns.includes(column)) {
    return false;
  }
  return updateItem(doc, rowId, { [column]: value }, origin);
}

/** 표 행을 지운다(PRD-10). 소프트 삭제라 ⌘Z로 살아나고 anchor는 deleted가 된다 */
export function deletePrdRow(
  doc: Y.Doc,
  rowId: string,
  origin?: unknown,
): boolean {
  return tableOfRow(doc, rowId) !== undefined && deleteItem(doc, rowId, origin);
}

/** 표 행 중 anchor가 되지 않는 종류(대상 사용자 · 리스크). FR 행만 requirement anchor다 */
const NON_ANCHOR_ROW_TYPES: ReadonlySet<unknown> = new Set(
  PrdTableKey.options
    .filter((table) => table !== PrdTableKey.enum.functional)
    .map((table) => PRD_TABLE_ROW_TYPE[table]),
);

export function isPrdAnchorItem(item: Readonly<Record<string, unknown>>) {
  return !NON_ANCHOR_ROW_TYPES.has(item[ROW_TYPE_KEY]);
}
