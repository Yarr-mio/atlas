import { selectPolicyTable, selectPolicyTableTitles } from '@polaris/doc-model';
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

export function findPolicyRow(doc: Y.Doc, rowId: string) {
  for (const { id } of selectPolicyTableTitles(doc)) {
    const table = selectPolicyTable(doc, id);
    const row = table?.rows.find((item) => item.id === rowId);
    if (table && row) {
      return { table, row };
    }
  }
  return null;
}

type PolicyRowPlace = NonNullable<ReturnType<typeof findPolicyRow>>;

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

function policyRowName(doc: Y.Doc, rowId: string): string | undefined {
  const place = findPolicyRow(doc, rowId);
  return place ? rowNameOf(place) : undefined;
}

/** 항목 이름. 이름이 없거나 못 찾으면 undefined */
export function refNameOf(doc: Y.Doc, id: string): string | undefined {
  return snapshotYdocItemFields(doc, id).type === PolicyItemType.enum.policy_row
    ? policyRowName(doc, id)
    : itemNameOf(doc, id);
}

/** 다른 항목을 가리키는 칸에 보일 이름 */
export const refLabelOf = (doc: Y.Doc, id: string): string =>
  refNameOf(doc, id) ?? shortId(id);

/** 정책 셀의 자리(`행 이름 · 열 이름`)와 지금 글 */
export function policyCellSummary(
  doc: Y.Doc,
  { rowId, columnId }: { rowId: string; columnId: string },
): { targetLabel: string; before: string | undefined } {
  const place = findPolicyRow(doc, rowId);
  const rowName = (place && rowNameOf(place)) ?? shortId(rowId);
  return {
    targetLabel: `${rowName} · ${itemLabelOf(doc, columnId)}`,
    before: clipSummary(place?.row.cells[columnId]),
  };
}
