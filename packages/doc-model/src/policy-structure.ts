import {
  POLICY_CELL_PREFIX,
  POLICY_FORMAT_PREFIX,
  type PolicyColumnRole,
  PolicyItemType,
  type PolicyTone,
  type PrdNode,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { itemsOf, ItemKey, type ItemMap } from './structure.ts';

/** 정책 항목 칸 이름(@polaris/schema PolicyItem과 같다) */
export const PolicyKey = {
  Type: 'type',
  Table: 'table',
  Title: 'title',
  Role: 'role',
  ColumnWidth: 'columnWidth',
  RowHeight: 'rowHeight',
  TextTone: 'textTone',
  FillTone: 'fillTone',
  HeaderTone: 'headerTone',
  RowFrom: 'rowFrom',
  RowTo: 'rowTo',
  ColumnFrom: 'columnFrom',
  ColumnTo: 'columnTo',
  Kind: 'kind',
  From: 'from',
  To: 'to',
  BendX: 'bendX',
  BendY: 'bendY',
  LabelAt: 'labelAt',
} as const;

export const cellKey = (columnId: string): string =>
  `${POLICY_CELL_PREFIX}${columnId}`;
export const formatKey = (columnId: string): string =>
  `${POLICY_FORMAT_PREFIX}${columnId}`;

export interface PolicyColumnView {
  readonly id: string;
  readonly title: string;
  readonly role?: PolicyColumnRole;
  readonly width?: number;
}

export interface PolicyRowView {
  readonly id: string;
  readonly height?: number;
  /** 열 id → 평문(블록을 줄바꿈으로 이음). 빈 셀은 없다 */
  readonly cells: Readonly<Record<string, string>>;
  /** 열 id → 블록 본문(읽기 전용 그리기). 예전 셀은 그 서식대로 읽은 블록 */
  readonly blocks: Readonly<Record<string, readonly PrdNode[]>>;
}

/** 지금 행 · 열 순서로 푼 병합 사각형(양 끝 포함 인덱스) */
export interface CellBox {
  readonly rowStart: number;
  readonly rowEnd: number;
  readonly columnStart: number;
  readonly columnEnd: number;
}

export interface PolicyMergeView extends CellBox {
  readonly id: string;
}

export interface PolicyTableStyle {
  readonly title: string;
  readonly textTone?: PolicyTone;
  readonly fillTone?: PolicyTone;
  readonly headerTone?: PolicyTone;
}

export interface PolicyTableView extends PolicyTableStyle {
  readonly id: string;
  readonly columns: readonly PolicyColumnView[];
  readonly rows: readonly PolicyRowView[];
  readonly merges: readonly PolicyMergeView[];
}

/** 셀 범위: 두 끝 셀의 행 · 열 id. 행 · 열 순서가 바뀌어도 같은 셀을 가리킨다 */
export interface PolicyCellRange {
  readonly rowFrom: string;
  readonly rowTo: string;
  readonly columnFrom: string;
  readonly columnTo: string;
}

export interface PolicyEntry {
  readonly id: string;
  readonly item: ItemMap;
}

export function isLive(item: ItemMap): boolean {
  return item.get(ItemKey.Deleted) !== true;
}

export function typeOf(item: ItemMap): unknown {
  return item.get(PolicyKey.Type);
}

/** 표 하나에 딸린 살아 있는 항목(열 · 행 · 병합) */
export function childrenOf(
  doc: Y.Doc,
  tableId: string,
  type?: PolicyItemType,
): PolicyEntry[] {
  const entries: PolicyEntry[] = [];
  for (const [id, item] of itemsOf(doc).entries()) {
    if (
      isLive(item) &&
      item.get(PolicyKey.Table) === tableId &&
      (type === undefined || typeOf(item) === type)
    ) {
      entries.push({ id, item });
    }
  }
  return entries;
}

export function liveRowCount(doc: Y.Doc): number {
  let count = 0;
  for (const item of itemsOf(doc).values()) {
    if (isLive(item) && typeOf(item) === PolicyItemType.enum.policy_row) {
      count += 1;
    }
  }
  return count;
}
