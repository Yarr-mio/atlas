import {
  type DocumentProposalChangeSummary,
  type FlowEditOp,
  type IaEditOp,
  type PolicyEditOp,
  ProposalOpKind,
  type ScreenEditOp,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { snapshotYdocItemFields } from '@/modules/document/ydoc-item-snapshot.ts';
import { SCREEN_CANVAS_SUMMARIES } from '@/modules/planning-proposal/planning-screen-summary.ts';
import {
  clipSummary,
  itemLabelOf,
  type FindPolicyRow,
  policyCellSummary,
  policyRowFinder,
  refLabelOf,
} from '@/modules/planning-proposal/planning-summary-text.ts';

type ChangeText = Omit<DocumentProposalChangeSummary, 'opKind' | 'detail'>;

export type SummaryBuilder<Op extends { op: string }> = {
  [K in Op['op']]: (
    op: Extract<Op, { op: K }>,
    doc: Y.Doc,
    kind: ProposalOpKind,
    findRow: FindPolicyRow,
  ) => ChangeText;
};

export function runSummaryBuilders<Op extends { op: string }>(
  ops: readonly Op[],
  { doc, kinds }: { doc: Y.Doc; kinds: readonly ProposalOpKind[] },
  builders: SummaryBuilder<Op>,
): DocumentProposalChangeSummary[] {
  const findRow = policyRowFinder(doc);
  return ops.map((op, index) => {
    const opKind = kinds[index]!;
    const build = builders[op.op as Op['op']] as (
      item: Op,
      doc: Y.Doc,
      kind: ProposalOpKind,
      findRow: FindPolicyRow,
    ) => ChangeText;
    const { before, ...text } = build(op, doc, opKind, findRow);
    // 빈 곳을 채우는 변경에는 이전 내용이 없다
    return opKind === ProposalOpKind.enum.create || before === undefined
      ? { opKind, ...text }
      : { opKind, ...text, before };
  });
}

/** 고치는 연산의 설명을 배지와 맞춘다: 채우면 작성, 비우면 내용 삭제 */
export function editLabel(
  target: string,
  kind: ProposalOpKind,
  createVerb = '내용 작성',
): string {
  switch (kind) {
    case ProposalOpKind.enum.create:
      return `${target} ${createVerb}`;
    case ProposalOpKind.enum.delete:
      return `${target} 내용 삭제`;
    case ProposalOpKind.enum.edit:
      return `${target} 수정`;
  }
}

/** 정책 행의 칸을 한 줄로. 열 id로 적은 칸은 열 이름으로 바꾼다 */
function policyRowText(
  doc: Y.Doc,
  cells: Readonly<Record<string, string>> = {},
): string | undefined {
  return clipSummary(
    Object.entries(cells)
      .map(([key, value]) => {
        const { title } = snapshotYdocItemFields(doc, key);
        return `${clipSummary(title) ?? key}: ${value}`;
      })
      .join(', '),
  );
}

const mk = (
  label: string,
  extra: Omit<ChangeText, 'label'> = {},
): ChangeText => ({ label, ...extra });

export const POLICY_SUMMARIES: SummaryBuilder<PolicyEditOp> = {
  add_table: (op) => mk('정책 표 추가', { after: clipSummary(op.title) }),
  update_table: (op, doc, kind) => {
    const target = itemLabelOf(doc, op.tableId);
    return mk(editLabel('정책 표', kind), {
      targetLabel: target,
      before: target,
      after: clipSummary(op.title),
    });
  },
  delete_table: (op, doc) =>
    mk('정책 표 삭제', { targetLabel: itemLabelOf(doc, op.tableId) }),
  add_column: (op, doc) =>
    mk('정책 열 추가', {
      targetLabel: itemLabelOf(doc, op.tableId),
      after: clipSummary(op.title),
    }),
  rename_column: (op, doc, kind) => {
    const target = itemLabelOf(doc, op.columnId);
    return mk(
      kind === ProposalOpKind.enum.edit
        ? '정책 열 이름 변경'
        : editLabel('정책 열 이름', kind, '작성'),
      {
        targetLabel: target,
        before: target,
        after: clipSummary(op.title),
      },
    );
  },
  delete_column: (op, doc) =>
    mk('정책 열 삭제', { targetLabel: itemLabelOf(doc, op.columnId) }),
  add_row: (op, doc) =>
    mk('정책 행 추가', {
      targetLabel: itemLabelOf(doc, op.tableId),
      after: policyRowText(doc, op.cells),
    }),
  set_cell: (op, doc, kind, findRow) =>
    mk(editLabel('정책 셀', kind, '작성'), {
      ...policyCellSummary(doc, op, findRow),
      after: clipSummary(op.value),
    }),
  delete_row: (op, doc, _kind, findRow) =>
    mk('정책 행 삭제', { targetLabel: refLabelOf(doc, op.rowId, findRow) }),
  add_relation: (op) =>
    mk('정책 관계선 추가', { after: clipSummary(op.label) }),
  delete_relation: (op, doc) =>
    mk('정책 관계선 삭제', {
      targetLabel: itemLabelOf(doc, op.relationId),
    }),
};

export const IA_SUMMARIES: SummaryBuilder<IaEditOp> = {
  add_node: (op) => mk('IA 노드 추가', { after: clipSummary(op.title) }),
  update_node: (op, doc, kind) => {
    const target = itemLabelOf(doc, op.nodeId);
    return mk(editLabel('IA 노드', kind), {
      targetLabel: target,
      before: target,
      after: clipSummary(op.title ?? op.kind),
    });
  },
  delete_node: (op, doc) =>
    mk('IA 노드 삭제', { targetLabel: itemLabelOf(doc, op.nodeId) }),
  add_link: (op) => mk('IA 이동 연결 추가', { after: clipSummary(op.title) }),
  update_link: (op, doc, kind) => {
    const target = itemLabelOf(doc, op.linkId);
    return mk(editLabel('IA 이동 연결', kind), {
      targetLabel: target,
      before: target,
      after: clipSummary(op.title ?? op.direction),
    });
  },
  delete_link: (op, doc) =>
    mk('IA 이동 연결 삭제', {
      targetLabel: itemLabelOf(doc, op.linkId),
    }),
};

export const FLOW_SUMMARIES: SummaryBuilder<FlowEditOp> = {
  add_flow: (op) => mk('흐름 추가', { after: clipSummary(op.title) }),
  update_flow: (op, doc, kind) =>
    mk(editLabel('흐름 정보', kind, '작성'), {
      targetLabel: itemLabelOf(doc, op.flowId),
      after: clipSummary(op.title ?? op.purpose),
    }),
  delete_flow: (op, doc) =>
    mk('흐름 삭제', { targetLabel: itemLabelOf(doc, op.flowId) }),
  add_step: (op, doc) =>
    mk('흐름 단계 추가', {
      targetLabel: itemLabelOf(doc, op.flowId),
      after: clipSummary(op.title ?? op.stepType),
    }),
  update_label: (op, doc, kind) => {
    const target = itemLabelOf(doc, op.itemId);
    return mk(editLabel('흐름 항목 텍스트', kind, '작성'), {
      targetLabel: target,
      before: target,
      after: clipSummary(op.label),
    });
  },
  add_edge: (op) => mk('흐름 연결선 추가', { after: clipSummary(op.label) }),
  add_note: (op) =>
    mk('흐름 메모/텍스트 추가', { after: clipSummary(op.text) }),
  delete_items: (op, doc) =>
    mk(`흐름 항목 ${op.itemIds.length}건 삭제`, {
      targetLabel: op.itemIds.map((id) => itemLabelOf(doc, id)).join(', '),
    }),
};

export const SCREEN_SUMMARIES: SummaryBuilder<ScreenEditOp> = {
  add_description: (op) =>
    mk('디스크립션 추가', { after: clipSummary(op.title) }),
  update_description: (op, doc, kind) => {
    const target = itemLabelOf(doc, op.descriptionId);
    return mk(editLabel('디스크립션', kind), {
      targetLabel: target,
      before: target,
      after: clipSummary(op.title ?? op.body),
    });
  },
  delete_description: (op, doc) =>
    mk('디스크립션 삭제', {
      targetLabel: itemLabelOf(doc, op.descriptionId),
    }),
  add_state: (op) => mk('화면 상태 추가', { after: clipSummary(op.name) }),
  update_state: (op, doc, kind) => {
    const target = itemLabelOf(doc, op.stateId);
    return mk(editLabel('화면 상태', kind), {
      targetLabel: target,
      before: target,
      after: clipSummary(op.name ?? op.kind),
    });
  },
  delete_state: (op, doc) =>
    mk('화면 상태 삭제', { targetLabel: itemLabelOf(doc, op.stateId) }),
  add_feature: (op) =>
    mk('기능 명세 추가', { after: clipSummary(op.fields.name) }),
  update_feature: (op, doc, kind) =>
    mk(editLabel('기능 명세', kind), {
      targetLabel: itemLabelOf(doc, op.featureId),
      after: clipSummary(
        op.fields.name ?? op.fields.action ?? op.fields.description,
      ),
    }),
  add_acceptance: (op) =>
    mk('인수 기준 추가', {
      after: clipSummary(
        op.fields.expected ?? op.fields.action ?? op.fields.condition,
      ),
    }),
  update_acceptance: (op, doc, kind) =>
    mk(editLabel('인수 기준', kind), {
      targetLabel: itemLabelOf(doc, op.acceptanceId),
      after: clipSummary(
        op.fields.expected ?? op.fields.action ?? op.fields.condition,
      ),
    }),
  delete_acceptance: (op, doc) =>
    mk('인수 기준 삭제', {
      targetLabel: itemLabelOf(doc, op.acceptanceId),
    }),
  ...SCREEN_CANVAS_SUMMARIES,
};
