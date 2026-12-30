import {
  type PolicyRowView,
  type PolicyTableView,
  selectPolicyTable,
  selectPolicyTableTitles,
} from '@polaris/doc-model';
import { PolicyColumnRole, PolicyItemType } from '@polaris/schema';
import type * as Y from 'yjs';
import { snapshotYdocItemFields } from '@/modules/document/ydoc-item-snapshot.ts';

const MAX_SNIPPET_LEN = 120;
const SHORT_ID_LEN = 8;

/** 접힌 변경에 보일 한 줄 */
export function clipSummary(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const text = value.replace(/\s+/g, ' ').trim();
  if (!text) {
    return undefined;
  }
  return text.length > MAX_SNIPPET_LEN
    ? `${text.slice(0, MAX_SNIPPET_LEN - 1)}…`
    : text;
}

const shortId = (id: string) => id.slice(0, SHORT_ID_LEN);

function itemNameOf(doc: Y.Doc, id: string): string | undefined {
  const fields = snapshotYdocItemFields(doc, id);
  return clipSummary(fields.title ?? fields.name ?? fields.text ?? fields.code);
}

export const itemLabelOf = (doc: Y.Doc, id: string): string =>
  itemNameOf(doc, id) ?? shortId(id);

interface PolicyRowPlace {
  readonly table: PolicyTableView;
  readonly row: PolicyRowView;
}
export type FindPolicyRow = (rowId: string) => PolicyRowPlace | undefined;

/**
 * 행이 있는 표를 찾는 함수. 처음 찾을 때 표를 한 번만 읽어 둔다.
 * 행마다 표를 다시 읽으면 큰 표에서 서버가 멈추므로 여러 행을 찾을 때 함께 쓴다. 문서를 고치면 새로 만든다
 */
export function policyRowFinder(doc: Y.Doc): FindPolicyRow {
  let places: ReadonlyMap<string, PolicyRowPlace> | undefined;
  return (rowId) => {
    places ??= new Map(
      selectPolicyTableTitles(doc).flatMap(({ id }) => {
        const table = selectPolicyTable(doc, id);
        return table
          ? table.rows.map((row) => [row.id, { table, row }] as const)
          : [];
      }),
    );
    return places.get(rowId);
  };
}

/** 정책 행 이름: 정책명 열의 글. 그 열이 없거나 비었으면 글이 있는 첫 열 */
function rowNameOf({ table, row }: PolicyRowPlace): string | undefined {
  const { columns } = table;
  const named = columns.filter(
    ({ role }) => role === PolicyColumnRole.enum.name,
  );
  return [...named, ...columns]
    .map(({ id }) => clipSummary(row.cells[id]))
    .find((name) => name !== undefined);
}

/** 항목 이름. 이름이 없거나 못 찾으면 undefined */
export function refNameOf(
  doc: Y.Doc,
  id: string,
  findRow: FindPolicyRow = policyRowFinder(doc),
): string | undefined {
  if (snapshotYdocItemFields(doc, id).type !== PolicyItemType.enum.policy_row) {
    return itemNameOf(doc, id);
  }
  const place = findRow(id);
  return place && rowNameOf(place);
}

/** 다른 항목을 가리키는 칸에 보일 이름 */
export const refLabelOf = (
  doc: Y.Doc,
  id: string,
  findRow?: FindPolicyRow,
): string => refNameOf(doc, id, findRow) ?? shortId(id);

/** 정책 셀의 자리(`행 이름 · 열 이름`)와 지금 글 */
export function policyCellSummary(
  doc: Y.Doc,
  { rowId, columnId }: { rowId: string; columnId: string },
  findRow: FindPolicyRow,
): { targetLabel: string; before: string | undefined } {
  const place = findRow(rowId);
  const rowName = (place && rowNameOf(place)) ?? shortId(rowId);
  return {
    targetLabel: `${rowName} · ${itemLabelOf(doc, columnId)}`,
    before: clipSummary(place?.row.cells[columnId]),
  };
}
