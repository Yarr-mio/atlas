import {
  POLICY_CELL_PREFIX,
  PolicyColumnRole,
  PolicyItemType,
  PolicyRelationKind,
  PolicyTone,
  type PrdNode,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { cellBlocksOf, cellTextOf } from './policy-cell-body.ts';
import { validMerges } from './policy-range.ts';
import { selectPolicyRelations } from './policy-relations.ts';
import {
  isLive,
  liveRowCount,
  PolicyKey,
  type PolicyCellRange,
  type PolicyColumnView,
  type PolicyRowView,
  type PolicyTableStyle,
  type PolicyTableView,
  typeOf,
} from './policy-structure.ts';
import { itemsOf, ItemKey, type ItemMap } from './structure.ts';

interface Sorted {
  readonly id: string;
  readonly pos: string;
}

function bySortKey(a: Sorted, b: Sorted): number {
  if (a.pos !== b.pos) {
    return a.pos < b.pos ? -1 : 1;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

const text = (item: ItemMap, key: string): string => {
  const value = item.get(key);
  return typeof value === 'string' ? value : '';
};

const size = (item: ItemMap, key: string): number | undefined => {
  const value = item.get(key);
  return typeof value === 'number' ? value : undefined;
};

const pos = (item: ItemMap): string => text(item, ItemKey.Pos);

function tone(item: ItemMap, key: string): PolicyTone | undefined {
  const parsed = PolicyTone.safeParse(item.get(key));
  return parsed.success ? parsed.data : undefined;
}

function toColumn(id: string, item: ItemMap): PolicyColumnView & Sorted {
  const role = PolicyColumnRole.safeParse(item.get(PolicyKey.Role));
  const width = size(item, PolicyKey.ColumnWidth);
  return {
    id,
    pos: pos(item),
    title: text(item, PolicyKey.Title),
    ...(role.success ? { role: role.data } : {}),
    ...(width === undefined ? {} : { width }),
  };
}

function toRow(id: string, item: ItemMap): PolicyRowView & Sorted {
  const cells: Record<string, string> = {};
  const blocks: Record<string, PrdNode[]> = {};
  for (const key of item.keys()) {
    if (!key.startsWith(POLICY_CELL_PREFIX)) {
      continue;
    }
    const columnId = key.slice(POLICY_CELL_PREFIX.length);
    const value = cellTextOf(item, columnId);
    if (value !== '') {
      cells[columnId] = value;
    }
    const body = cellBlocksOf(item, columnId);
    if (body.length > 0) {
      blocks[columnId] = body;
    }
  }
  const height = size(item, PolicyKey.RowHeight);
  return {
    id,
    pos: pos(item),
    cells,
    blocks,
    ...(height === undefined ? {} : { height }),
  };
}

function toMerge(id: string, item: ItemMap): PolicyCellRange & Sorted {
  return {
    id,
    pos: pos(item),
    rowFrom: text(item, PolicyKey.RowFrom),
    rowTo: text(item, PolicyKey.RowTo),
    columnFrom: text(item, PolicyKey.ColumnFrom),
    columnTo: text(item, PolicyKey.ColumnTo),
  };
}

function strip<T extends Sorted>({ pos: _pos, ...rest }: T): Omit<T, 'pos'> {
  return rest;
}

function tableItem(doc: Y.Doc, id: string): ItemMap | undefined {
  const item = itemsOf(doc).get(id);
  return item &&
    isLive(item) &&
    typeOf(item) === PolicyItemType.enum.policy_table
    ? item
    : undefined;
}

interface Children {
  columns: (PolicyColumnView & Sorted)[];
  rows: (PolicyRowView & Sorted)[];
  merges: (PolicyCellRange & Sorted)[];
}

function collectChildren(doc: Y.Doc, tableId: string): Children {
  const children: Children = { columns: [], rows: [], merges: [] };
  for (const [id, item] of itemsOf(doc).entries()) {
    if (!isLive(item) || item.get(PolicyKey.Table) !== tableId) {
      continue;
    }
    const type = typeOf(item);
    if (type === PolicyItemType.enum.policy_column) {
      children.columns.push(toColumn(id, item));
    } else if (type === PolicyItemType.enum.policy_row) {
      children.rows.push(toRow(id, item));
    } else if (type === PolicyItemType.enum.policy_merge) {
      children.merges.push(toMerge(id, item));
    }
  }
  return children;
}

function styleOf(table: ItemMap): PolicyTableStyle {
  const style: {
    -readonly [K in keyof PolicyTableStyle]: PolicyTableStyle[K];
  } = { title: text(table, PolicyKey.Title) };
  const keys = [
    ['textTone', PolicyKey.TextTone],
    ['fillTone', PolicyKey.FillTone],
    ['headerTone', PolicyKey.HeaderTone],
  ] as const;
  for (const [field, key] of keys) {
    const value = tone(table, key);
    if (value) {
      style[field] = value;
    }
  }
  return style;
}

/** 표 하나: 머리 · 열 · 행 · 병합을 지금 순서로. 없거나 지운 표면 undefined */
export function selectPolicyTable(
  doc: Y.Doc,
  tableId: string,
): PolicyTableView | undefined {
  const table = tableItem(doc, tableId);
  if (!table) {
    return undefined;
  }
  const { columns, rows, merges } = collectChildren(doc, tableId);
  const orderedColumns = columns.sort(bySortKey).map(strip);
  const orderedRows = rows.sort(bySortKey).map(strip);
  return {
    id: tableId,
    ...styleOf(table),
    columns: orderedColumns,
    rows: orderedRows,
    merges: validMerges(orderedColumns, orderedRows, merges.sort(bySortKey)),
  };
}

export interface PolicySummary {
  readonly tableCount: number;
  readonly rowCount: number;
  /** 보이는 관계선 수(POL-1 "표 관계 N · 행 관계 N") */
  readonly tableRelationCount: number;
  readonly rowRelationCount: number;
}

/** 왼쪽 아래 개수 · 행 한도 판단용 */
export function selectPolicySummary(doc: Y.Doc): PolicySummary {
  let tableCount = 0;
  for (const item of itemsOf(doc).values()) {
    if (isLive(item) && typeOf(item) === PolicyItemType.enum.policy_table) {
      tableCount += 1;
    }
  }
  const relations = selectPolicyRelations(doc);
  const tableRelationCount = relations.filter(
    (relation) => relation.kind === PolicyRelationKind.enum.table,
  ).length;
  return {
    tableCount,
    rowCount: liveRowCount(doc),
    tableRelationCount,
    rowRelationCount: relations.length - tableRelationCount,
  };
}

export interface PolicyTableTitle {
  readonly id: string;
  readonly title: string;
}

/** 표 id · 이름을 표 순서로(CSV 가져오기의 `가져올 표`) */
export function selectPolicyTableTitles(doc: Y.Doc): PolicyTableTitle[] {
  const tables: (PolicyTableTitle & Sorted)[] = [];
  for (const [id, item] of itemsOf(doc).entries()) {
    if (isLive(item) && typeOf(item) === PolicyItemType.enum.policy_table) {
      tables.push({ id, pos: pos(item), title: text(item, PolicyKey.Title) });
    }
  }
  return tables.sort(bySortKey).map(strip);
}
