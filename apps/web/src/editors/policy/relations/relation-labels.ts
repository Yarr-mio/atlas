import { type PolicyRelationEnd, selectPolicyTable } from '@polaris/doc-model';
import { PolicyColumnRole, PolicyRelationKind } from '@polaris/schema';
import type * as Y from 'yjs';

export const RELATION_KIND_LABEL: Readonly<
  Record<PolicyRelationKind, { name: string; detail: string }>
> = {
  [PolicyRelationKind.enum.table]: { name: '표 관계', detail: '표 머리끼리' },
  [PolicyRelationKind.enum.row]: { name: '행 관계', detail: '행 연결점끼리' },
};

/** 패널 시작 · 도착 글자(C08): "표 · 회원", "행 · 회원 2행 REQ-01" */
export function relationEndLabel(
  doc: Y.Doc,
  kind: PolicyRelationKind,
  end: PolicyRelationEnd,
): string {
  const table = selectPolicyTable(doc, end.table);
  if (!table) {
    return '';
  }
  if (kind === PolicyRelationKind.enum.table) {
    return `표 · ${table.title}`;
  }
  const index = table.rows.findIndex((row) => row.id === end.id);
  const code = table.columns.find(
    (column) => column.role === PolicyColumnRole.enum.code,
  );
  const codeText = code ? table.rows[index]?.cells[code.id] : undefined;
  return [`행 · ${table.title} ${index + 1}행`, codeText]
    .filter(Boolean)
    .join(' ');
}
