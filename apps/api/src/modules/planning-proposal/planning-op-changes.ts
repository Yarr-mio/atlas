import { selectPrdInfo, visibleDependents } from '@polaris/doc-model';
import {
  type DocumentProposalChangeDetail,
  type DocumentProposalOpsPayload,
  type FlowEditOp,
  FlowItemType,
  type IaEditOp,
  IaItemType,
  type PlanningKind,
  PRD_TABLE_ROW_TYPE,
  type PrdEditOp,
  ProposalOpKind,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  changeKindOf,
  type FieldChange,
  filledText,
  isChanged,
} from '@/modules/document/content-change.ts';
import { POLICY_OP_CHANGES } from '@/modules/planning-proposal/planning-op-changes-policy.ts';
import {
  addedNodeNames,
  SCREEN_OP_CHANGES,
} from '@/modules/planning-proposal/planning-op-changes-screens.ts';
import {
  type OpChangeReaders,
  PlanningOpReader,
} from '@/modules/planning-proposal/planning-op-reader.ts';

const ADD_PREFIX = 'add_';
const DELETE_PREFIX = 'delete_';
const LINE_BREAK = '\n';

type AnyOp = DocumentProposalOpsPayload['ops'][number];
type Side = 'before' | 'after';

const PRD_OP_CHANGES: OpChangeReaders<PrdEditOp> = {
  set_info: ({ field, value }, { doc }) => [
    { before: filledText(selectPrdInfo(doc)[field]), after: filledText(value) },
  ],
  update_section: (op, reader) => reader.section(op),
  add_row: ({ table, cells = {} }, reader) =>
    reader.added(PRD_TABLE_ROW_TYPE[table], cells),
  update_row: ({ rowId, cells }, reader) => reader.updated(rowId, cells),
  delete_row: ({ rowId }, reader) => reader.removed(rowId),
};

const IA_OP_CHANGES: OpChangeReaders<IaEditOp> = {
  add_node: ({ title, kind, parentId }, reader) =>
    reader.added(IaItemType.enum.ia_node, { title, kind, parent: parentId }),
  update_node: ({ nodeId, title, kind, parentId }, reader) =>
    reader.updated(nodeId, { title, kind, parent: parentId }),
  delete_node: ({ nodeId }, reader) => reader.removed(nodeId),
  add_link: ({ title, direction, fromId, toId }, reader) =>
    reader.added(IaItemType.enum.ia_link, {
      title,
      direction,
      from: fromId,
      to: toId,
    }),
  update_link: ({ linkId, title, direction, fromId, toId }, reader) =>
    reader.updated(linkId, { title, direction, from: fromId, to: toId }),
  delete_link: ({ linkId }, reader) => reader.removed(linkId),
};

const FLOW_TEXT_KEY = 'text';
const FLOW_TITLE_KEY = 'title';
const TEXT_ITEMS: ReadonlySet<unknown> = new Set([
  FlowItemType.enum.flow_text,
  FlowItemType.enum.flow_memo,
]);

const FLOW_OP_CHANGES: OpChangeReaders<FlowEditOp> = {
  add_flow: ({ title }, reader) =>
    reader.added(FlowItemType.enum.flow, { title }),
  update_flow: ({ flowId, title, purpose, role, startCondition }, reader) =>
    reader.updated(flowId, { title, purpose, role, startCondition }),
  delete_flow: ({ flowId }, reader) => reader.removed(flowId),
  add_step: ({ title, stepType }, reader) =>
    reader.added(FlowItemType.enum.flow_step, { title, stepType }),
  update_label: ({ itemId, label }, reader) =>
    reader.updated(itemId, {
      [TEXT_ITEMS.has(reader.fieldsOf(itemId).type)
        ? FLOW_TEXT_KEY
        : FLOW_TITLE_KEY]: label,
    }),
  add_edge: ({ label, fromStepId, toStepId }, reader) =>
    reader.added(FlowItemType.enum.flow_edge, {
      title: label,
      from: fromStepId,
      to: toStepId,
    }),
  add_note: ({ kind, text }, reader) => reader.added(kind, { text }),
  delete_items: ({ itemIds }, reader) =>
    reader.removedItems(
      new Set([...itemIds, ...visibleDependents(reader.doc, new Set(itemIds))]),
    ),
};

type ReadChanges = (op: AnyOp, reader: PlanningOpReader) => FieldChange[];

const OP_CHANGES = {
  prd: PRD_OP_CHANGES,
  ia: IA_OP_CHANGES,
  policy: POLICY_OP_CHANGES,
  flow: FLOW_OP_CHANGES,
  screens: SCREEN_OP_CHANGES,
} as unknown as Record<PlanningKind, Record<AnyOp['op'], ReadChanges>>;

const isStartFrame = (op: AnyOp) => 'start' in op && op.start === true;

/**
 * 항목을 만드는 연산은 추가, 지우는 연산은 삭제. 고치는 연산은 바꿀 칸의 이전 상태로 가른다.
 * 새 프레임이 있던 시작 화면을 바꾸면 만들기만 하는 것이 아니라 수정이다.
 * 이름만으로 갈리는 연산은 바꿀 칸을 읽지 않는다(큰 표를 지울 때 표 전체를 읽게 된다)
 */
function kindOf(
  op: AnyOp,
  readChanges: () => readonly FieldChange[],
): ProposalOpKind {
  if (op.op.startsWith(DELETE_PREFIX)) {
    return ProposalOpKind.enum.delete;
  }
  if (op.op.startsWith(ADD_PREFIX)) {
    return isStartFrame(op) &&
      readChanges().some(({ before }) => before !== null)
      ? ProposalOpKind.enum.edit
      : ProposalOpKind.enum.create;
  }
  return changeKindOf(readChanges());
}

/** 연산마다 지금 문서에서 추가 · 수정 · 삭제 중 무엇인지. 앞선 연산이 채운 곳도 요청 전 상태로 본다 */
export function planningOpKinds(
  doc: Y.Doc,
  { kind, ops }: DocumentProposalOpsPayload,
): ProposalOpKind[] {
  return ops.map((op) =>
    kindOf(op, () => OP_CHANGES[kind][op.op](op, new PlanningOpReader(doc))),
  );
}

function sideText(changes: readonly FieldChange[], side: Side): string | null {
  const lines = changes.flatMap(({ label, [side]: text }) => {
    if (text === null) {
      return [];
    }
    if (label === undefined) {
      return [text];
    }
    return [`${label}:${text.includes(LINE_BREAK) ? LINE_BREAK : ' '}${text}`];
  });
  return lines.length > 0 ? lines.join(LINE_BREAK) : null;
}

function detailOf(
  kind: ProposalOpKind,
  changes: readonly FieldChange[],
): DocumentProposalChangeDetail | null {
  const changed = changes.filter(isChanged);
  const before =
    kind === ProposalOpKind.enum.create ? null : sideText(changed, 'before');
  const after =
    kind === ProposalOpKind.enum.delete ? null : sideText(changed, 'after');
  return before === null && after === null ? null : { before, after };
}

/**
 * 연산마다 펼쳐 볼 전 · 후 전체 내용. 후는 수락한 뒤의 모습이라 앞선 연산이 쓴 내용까지 담는다.
 * 추가는 후만, 삭제는 전만 있고, 바뀌는 글이 없으면 null
 */
export function planningOpDetails(
  doc: Y.Doc,
  { kind, ops }: DocumentProposalOpsPayload,
  kinds: readonly ProposalOpKind[],
): (DocumentProposalChangeDetail | null)[] {
  const reader = new PlanningOpReader(doc, addedNodeNames(ops));
  return ops.map((op, index) =>
    detailOf(kinds[index]!, OP_CHANGES[kind][op.op](op, reader)),
  );
}
