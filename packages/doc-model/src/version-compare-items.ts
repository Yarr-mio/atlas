import {
  type AnchorKind,
  type DocItem,
  type DocumentContent,
  type PlanningKind,
  PRD_TABLE_COLUMNS,
  PRD_TABLE_ROW_TYPE,
  PrdTableKey,
} from '@polaris/schema';
import type { AnchorSourceItem } from './policy-projection.ts';
import { ANCHOR_KIND_OF, anchorSourceItems } from './projection.ts';
import { ItemKey } from './structure.ts';

/** 절에 든 표 행 칸 이름 앞붙임: `row:<행 id>` */
export const PRD_ROW_FIELD_PREFIX = 'row:';

const ROW_TYPE_KEY = 'type';
const CELL_SEPARATOR = ' · ';

/** 비교할 항목 하나: anchor 칸 + anchor 종류 + 순서(순서만 바뀌면 moved) */
export interface CompareItem extends AnchorSourceItem {
  kind: AnchorKind;
  pos: string;
}

type Items = Readonly<Record<string, DocItem>>;

/** FR 표 밖의 PRD 표(대상 사용자 · 리스크)는 anchor가 아니라서 그 절의 칸으로 본다 */
const SECTION_TABLES = PrdTableKey.options.filter(
  (table) => table !== PrdTableKey.enum.functional,
);

function rowText(row: DocItem, table: PrdTableKey): string {
  return PRD_TABLE_COLUMNS[table]
    .map((column) => row[column])
    .filter((cell) => typeof cell === 'string' && cell !== '')
    .join(CELL_SEPARATOR);
}

function tableRowFields(
  items: Items,
  table: PrdTableKey,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(items)
      .filter(
        ([, item]) =>
          item[ROW_TYPE_KEY] === PRD_TABLE_ROW_TYPE[table] &&
          item.deleted !== true,
      )
      .map(([id, row]) => [
        `${PRD_ROW_FIELD_PREFIX}${id}`,
        rowText(row, table),
      ]),
  );
}

function withSectionRows(
  item: AnchorSourceItem,
  content: DocumentContent,
): AnchorSourceItem {
  const sectionKey = content.prd?.sections[item.itemKey]?.key;
  const table = SECTION_TABLES.find((key) => key === sectionKey);
  if (!table) {
    return item;
  }
  return {
    ...item,
    fields: { ...item.fields, ...tableRowFields(content.items, table) },
  };
}

/** 한쪽 상태의 비교 항목: 문서 종류별 anchor(투영과 같다). 절은 문서 순서가 고정이라 절 키를 순서로 쓴다 */
export function versionCompareItems(
  content: DocumentContent,
  documentType: PlanningKind,
): Map<string, CompareItem> {
  return new Map(
    anchorSourceItems(content, documentType).map((item) => {
      const pos =
        content.items[item.itemKey]?.[ItemKey.Pos] ??
        content.prd?.sections[item.itemKey]?.key ??
        item.itemKey;
      return [
        item.itemKey,
        {
          ...withSectionRows(item, content),
          kind: item.kind ?? ANCHOR_KIND_OF[documentType],
          pos,
        },
      ];
    }),
  );
}
