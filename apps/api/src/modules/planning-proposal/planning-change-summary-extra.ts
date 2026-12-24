import { selectPolicyTable, selectPolicyTableTitles } from '@polaris/doc-model';
import {
  classifyPlanningOpKind,
  type DocumentProposalChangeSummary,
  type FlowEditOp,
  type IaEditOp,
  PolicyColumnRole,
  type PolicyEditOp,
  type ScreenEditOp,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { snapshotYdocItemFields } from '@/modules/document/ydoc-item-snapshot.ts';

const MAX_SNIPPET_LEN = 120;
const SHORT_ID_LEN = 8;

type SummaryBuilder<Op extends { op: string }> = {
  [K in Op['op']]: (
    op: Extract<Op, { op: K }>,
    doc: Y.Doc | undefined,
  ) => DocumentProposalChangeSummary;
};

export function runSummaryBuilders<Op extends { op: string }>(
  ops: readonly Op[],
  doc: Y.Doc | undefined,
  builders: SummaryBuilder<Op>,
): DocumentProposalChangeSummary[] {
  return ops.map((op) =>
    (
      builders[op.op as Op['op']] as (
        item: Op,
        d: Y.Doc | undefined,
      ) => DocumentProposalChangeSummary
    )(op, doc),
  );
}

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

export function itemLabelOf(doc: Y.Doc | undefined, id: string): string {
  if (!doc) {
    return id.slice(0, SHORT_ID_LEN);
  }
  const fields = snapshotYdocItemFields(doc, id);
  const title = clipSummary(
    fields.title ?? fields.name ?? fields.text ?? fields.code,
  );
  return title ?? id.slice(0, SHORT_ID_LEN);
}

export function summarizeCells(
  cells: Record<string, string> | undefined,
): string | undefined {
  if (!cells) {
    return undefined;
  }
  return clipSummary(
    Object.entries(cells)
      .map(([k, v]) => `${k}: ${v}`)
      .join(', '),
  );
}

function findPolicyRowCell(doc: Y.Doc, rowId: string, colId: string) {
  for (const { id } of selectPolicyTableTitles(doc)) {
    const table = selectPolicyTable(doc, id);
    const row = table?.rows.find((r) => r.id === rowId);
    if (table && row) {
      return { table, row, col: table.columns.find((c) => c.id === colId) };
    }
  }
  return null;
}

function policyCellValue(doc: Y.Doc | undefined, rowId: string, colId: string) {
  const fallback = {
    rowLabel: rowId.slice(0, SHORT_ID_LEN),
    colLabel: colId.slice(0, SHORT_ID_LEN),
    text: undefined as string | undefined,
  };
  const found = doc ? findPolicyRowCell(doc, rowId, colId) : null;
  if (!found) {
    return fallback;
  }
  const nameCol =
    found.table.columns.find((c) => c.role === PolicyColumnRole.enum.name) ??
    found.col;
  return {
    rowLabel:
      clipSummary(nameCol ? found.row.cells[nameCol.id] : undefined) ??
      fallback.rowLabel,
    colLabel: clipSummary(found.col?.title) ?? fallback.colLabel,
    text: clipSummary(found.row.cells[colId]),
  };
}

const mk = (
  op: string,
  label: string,
  extra: Omit<DocumentProposalChangeSummary, 'opKind' | 'label'> = {},
): DocumentProposalChangeSummary => ({
  opKind: classifyPlanningOpKind(op),
  label,
  ...extra,
});

export const POLICY_SUMMARIES: SummaryBuilder<PolicyEditOp> = {
  add_table: (op) =>
    mk(op.op, '정책 표 추가', { after: clipSummary(op.title) }),
  update_table: (op, doc) => {
    const target = itemLabelOf(doc, op.tableId);
    return mk(op.op, '정책 표 수정', {
      targetLabel: target,
      before: target,
      after: clipSummary(op.title),
    });
  },
  delete_table: (op, doc) =>
    mk(op.op, '정책 표 삭제', { targetLabel: itemLabelOf(doc, op.tableId) }),
  add_column: (op, doc) =>
    mk(op.op, '정책 열 추가', {
      targetLabel: itemLabelOf(doc, op.tableId),
      after: clipSummary(op.title),
    }),
  rename_column: (op, doc) => {
    const target = itemLabelOf(doc, op.columnId);
    return mk(op.op, '정책 열 이름 변경', {
      targetLabel: target,
      before: target,
      after: clipSummary(op.title),
    });
  },
  delete_column: (op, doc) =>
    mk(op.op, '정책 열 삭제', { targetLabel: itemLabelOf(doc, op.columnId) }),
  add_row: (op, doc) =>
    mk(op.op, '정책 행 추가', {
      targetLabel: itemLabelOf(doc, op.tableId),
      after: summarizeCells(op.cells),
    }),
  set_cell: (op, doc) => {
    const cell = policyCellValue(doc, op.rowId, op.columnId);
    return mk(op.op, '정책 셀 수정', {
      targetLabel: `${cell.rowLabel} · ${cell.colLabel}`,
      before: cell.text,
      after: clipSummary(op.value),
    });
  },
  delete_row: (op, doc) =>
    mk(op.op, '정책 행 삭제', { targetLabel: itemLabelOf(doc, op.rowId) }),
  add_relation: (op) =>
    mk(op.op, '정책 관계선 추가', { after: clipSummary(op.label) }),
  delete_relation: (op, doc) =>
    mk(op.op, '정책 관계선 삭제', {
      targetLabel: itemLabelOf(doc, op.relationId),
    }),
};

export const IA_SUMMARIES: SummaryBuilder<IaEditOp> = {
  add_node: (op) => mk(op.op, 'IA 노드 추가', { after: clipSummary(op.title) }),
  update_node: (op, doc) => {
    const target = itemLabelOf(doc, op.nodeId);
    return mk(op.op, 'IA 노드 수정', {
      targetLabel: target,
      before: target,
      after: clipSummary(op.title ?? op.kind),
    });
  },
  delete_node: (op, doc) =>
    mk(op.op, 'IA 노드 삭제', { targetLabel: itemLabelOf(doc, op.nodeId) }),
  add_link: (op) =>
    mk(op.op, 'IA 이동 연결 추가', { after: clipSummary(op.title) }),
  update_link: (op, doc) => {
    const target = itemLabelOf(doc, op.linkId);
    return mk(op.op, 'IA 이동 연결 수정', {
      targetLabel: target,
      before: target,
      after: clipSummary(op.title ?? op.direction),
    });
  },
  delete_link: (op, doc) =>
    mk(op.op, 'IA 이동 연결 삭제', {
      targetLabel: itemLabelOf(doc, op.linkId),
    }),
};

export const FLOW_SUMMARIES: SummaryBuilder<FlowEditOp> = {
  add_flow: (op) => mk(op.op, '흐름 추가', { after: clipSummary(op.title) }),
  update_flow: (op, doc) =>
    mk(op.op, '흐름 정보 수정', {
      targetLabel: itemLabelOf(doc, op.flowId),
      after: clipSummary(op.title ?? op.purpose),
    }),
  delete_flow: (op, doc) =>
    mk(op.op, '흐름 삭제', { targetLabel: itemLabelOf(doc, op.flowId) }),
  add_step: (op, doc) =>
    mk(op.op, '흐름 단계 추가', {
      targetLabel: itemLabelOf(doc, op.flowId),
      after: clipSummary(op.title ?? op.stepType),
    }),
  update_label: (op, doc) => {
    const target = itemLabelOf(doc, op.itemId);
    return mk(op.op, '흐름 항목 텍스트 수정', {
      targetLabel: target,
      before: target,
      after: clipSummary(op.label),
    });
  },
  add_edge: (op) =>
    mk(op.op, '흐름 연결선 추가', { after: clipSummary(op.label) }),
  add_note: (op) =>
    mk(op.op, '흐름 메모/텍스트 추가', { after: clipSummary(op.text) }),
  delete_items: (op, doc) =>
    mk(op.op, `흐름 항목 ${op.itemIds.length}건 삭제`, {
      targetLabel: op.itemIds.map((id) => itemLabelOf(doc, id)).join(', '),
    }),
};

export const SCREEN_SUMMARIES: SummaryBuilder<ScreenEditOp> = {
  add_description: (op) =>
    mk(op.op, '디스크립션 추가', { after: clipSummary(op.title) }),
  update_description: (op, doc) => {
    const target = itemLabelOf(doc, op.descriptionId);
    return mk(op.op, '디스크립션 수정', {
      targetLabel: target,
      before: target,
      after: clipSummary(op.title ?? op.body),
    });
  },
  delete_description: (op, doc) =>
    mk(op.op, '디스크립션 삭제', {
      targetLabel: itemLabelOf(doc, op.descriptionId),
    }),
  add_state: (op) =>
    mk(op.op, '화면 상태 추가', { after: clipSummary(op.name) }),
  update_state: (op, doc) => {
    const target = itemLabelOf(doc, op.stateId);
    return mk(op.op, '화면 상태 수정', {
      targetLabel: target,
      before: target,
      after: clipSummary(op.name ?? op.kind),
    });
  },
  delete_state: (op, doc) =>
    mk(op.op, '화면 상태 삭제', { targetLabel: itemLabelOf(doc, op.stateId) }),
  add_feature: (op) =>
    mk(op.op, '기능 명세 추가', { after: clipSummary(op.fields.name) }),
  update_feature: (op, doc) =>
    mk(op.op, '기능 명세 수정', {
      targetLabel: itemLabelOf(doc, op.featureId),
      after: clipSummary(
        op.fields.name ?? op.fields.action ?? op.fields.description,
      ),
    }),
  add_acceptance: (op) =>
    mk(op.op, '인수 기준 추가', {
      after: clipSummary(
        op.fields.expected ?? op.fields.action ?? op.fields.condition,
      ),
    }),
  update_acceptance: (op, doc) =>
    mk(op.op, '인수 기준 수정', {
      targetLabel: itemLabelOf(doc, op.acceptanceId),
      after: clipSummary(
        op.fields.expected ?? op.fields.action ?? op.fields.condition,
      ),
    }),
  delete_acceptance: (op, doc) =>
    mk(op.op, '인수 기준 삭제', {
      targetLabel: itemLabelOf(doc, op.acceptanceId),
    }),
  add_node: (op) =>
    mk(op.op, `캔버스 노드 추가 (${op.type})`, {
      after: clipSummary(op.name ?? op.text ?? op.screenId),
    }),
  update_node: (op, doc) =>
    mk(op.op, '캔버스 노드 수정', {
      targetLabel: itemLabelOf(doc, op.nodeId),
      after: clipSummary(op.patch?.name ?? op.patch?.text),
    }),
  move_node: (op, doc) =>
    mk(op.op, '캔버스 노드 이동', {
      targetLabel: itemLabelOf(doc, op.nodeId),
      after: op.parent ? itemLabelOf(doc, op.parent) : 'root',
    }),
  set_click_action: (op, doc) =>
    mk(op.op, '클릭 동작 설정', {
      targetLabel: itemLabelOf(doc, op.nodeId),
      after: op.action,
    }),
  set_start_screen: (op, doc) =>
    mk(op.op, '시작 화면 설정', {
      after: op.frameId ? itemLabelOf(doc, op.frameId) : '해제',
    }),
  delete_nodes: (op, doc) =>
    mk(op.op, `캔버스 노드 ${op.nodeIds.length}건 삭제`, {
      targetLabel: op.nodeIds.map((id) => itemLabelOf(doc, id)).join(', '),
    }),
};
