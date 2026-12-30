import {
  canonicalJson,
  prdBodyJson,
  prdSectionBody,
  selectPrdInfo,
  selectPrdSections,
} from '@polaris/doc-model';
import {
  type DocumentProposalOpsPayload,
  type FlowEditOp,
  type IaEditOp,
  PlanningKind,
  type PolicyEditOp,
  type PrdEditOp,
  type ScreenEditOp,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { snapshotYdocItemFields } from '@/modules/document/ydoc-item-snapshot.ts';
import {
  collectDeleteClosure,
  currentStartFrameId,
  isTopLevelFrameId,
} from '@/modules/planning-proposal/planning-ops-screen-closure.ts';
import {
  type FindPolicyRow,
  policyRowFinder,
} from '@/modules/planning-proposal/planning-summary-text.ts';
import { contentHash } from '@/modules/projection/content-hash.ts';

const MISSING_SENTINEL = '__MISSING__';

/** 어긋난 대상을 가리키는 내부 이름. 사람에게는 describeConflicts로 풀어 보여 준다 */
export const START_FRAME_KEY = 'screens:start';
export const ConflictKeyPrefix = {
  Item: 'item:',
  PrdInfo: 'prd:info:',
  PrdSection: 'prd:section:',
  PolicyCell: 'policy:cell:',
  DeleteClosure: 'screens:delete-closure:',
} as const;

type HashEntry = [string, string];
type HashMap<Op extends { op: string }> = {
  [K in Op['op']]: (
    doc: Y.Doc,
    op: Extract<Op, { op: K }>,
    findRow: FindPolicyRow,
  ) => HashEntry[];
};

function hashValue(value: unknown): string {
  return contentHash(canonicalJson(value));
}

function hashItem(doc: Y.Doc, id: string): HashEntry {
  const fields = snapshotYdocItemFields(doc, id);
  return [
    `${ConflictKeyPrefix.Item}${id}`,
    hashValue(Object.keys(fields).length > 0 ? fields : MISSING_SENTINEL),
  ];
}

function policyCellSnapshot(
  doc: Y.Doc,
  { rowId, columnId }: { rowId: string; columnId: string },
  findRow: FindPolicyRow,
): unknown {
  const rowFields = snapshotYdocItemFields(doc, rowId);
  if (Object.keys(rowFields).length === 0) {
    return MISSING_SENTINEL;
  }
  return {
    deleted: rowFields.deleted === true,
    text: findRow(rowId)?.row.cells[columnId] ?? '',
  };
}

function collectHashes<Op extends { op: string }>(
  doc: Y.Doc,
  ops: readonly Op[],
  map: HashMap<Op>,
): HashEntry[] {
  const findRow = policyRowFinder(doc);
  return ops.flatMap((op) =>
    (
      map[op.op as Op['op']] as (
        d: Y.Doc,
        o: Op,
        f: FindPolicyRow,
      ) => HashEntry[]
    )(doc, op, findRow),
  );
}

const none = (): HashEntry[] => [];

const PRD_HASHERS: HashMap<PrdEditOp> = {
  set_info: (doc, op) => [
    [
      `${ConflictKeyPrefix.PrdInfo}${op.field}`,
      hashValue(selectPrdInfo(doc)[op.field] ?? ''),
    ],
  ],
  update_section: (doc, op) => {
    const id =
      op.sectionId ??
      selectPrdSections(doc).find((s) => s.key === op.sectionKey)?.id;
    const body = id ? prdSectionBody(doc, id) : null;
    return [
      [
        `${ConflictKeyPrefix.PrdSection}${id ?? op.sectionKey ?? ''}`,
        hashValue(body ? prdBodyJson(body) : MISSING_SENTINEL),
      ],
    ];
  },
  add_row: none,
  update_row: (doc, op) => [hashItem(doc, op.rowId)],
  delete_row: (doc, op) => [hashItem(doc, op.rowId)],
};

const IA_HASHERS: HashMap<IaEditOp> = {
  add_node: none,
  update_node: (doc, op) => [hashItem(doc, op.nodeId)],
  delete_node: (doc, op) => [hashItem(doc, op.nodeId)],
  add_link: none,
  update_link: (doc, op) => [hashItem(doc, op.linkId)],
  delete_link: (doc, op) => [hashItem(doc, op.linkId)],
};

const POLICY_HASHERS: HashMap<PolicyEditOp> = {
  add_table: none,
  update_table: (doc, op) => [hashItem(doc, op.tableId)],
  delete_table: (doc, op) => [hashItem(doc, op.tableId)],
  add_column: none,
  rename_column: (doc, op) => [hashItem(doc, op.columnId)],
  delete_column: (doc, op) => [hashItem(doc, op.columnId)],
  add_row: none,
  set_cell: (doc, op, findRow) => [
    [
      `${ConflictKeyPrefix.PolicyCell}${op.rowId}:${op.columnId}`,
      hashValue(policyCellSnapshot(doc, op, findRow)),
    ],
  ],
  delete_row: (doc, op) => [hashItem(doc, op.rowId)],
  add_relation: none,
  delete_relation: (doc, op) => [hashItem(doc, op.relationId)],
};

const FLOW_HASHERS: HashMap<FlowEditOp> = {
  add_flow: none,
  update_flow: (doc, op) => [hashItem(doc, op.flowId)],
  delete_flow: (doc, op) => [hashItem(doc, op.flowId)],
  add_step: none,
  update_label: (doc, op) => [hashItem(doc, op.itemId)],
  add_edge: none,
  add_note: none,
  delete_items: (doc, op) => op.itemIds.map((id) => hashItem(doc, id)),
};

const hashStart = (doc: Y.Doc): HashEntry => [
  START_FRAME_KEY,
  hashValue(currentStartFrameId(doc) ?? MISSING_SENTINEL),
];

/**
 * 시작 화면으로 정할 프레임은 이름 · 위치 · 내용이 바뀌어도 된다.
 * 지워지거나 다른 화면 안으로 들어가 시작 화면이 될 수 없을 때만 항목을 더해 충돌로 만든다
 */
function hashUnusableStart(doc: Y.Doc, frameId: string | null): HashEntry[] {
  return frameId === null || isTopLevelFrameId(doc, frameId)
    ? []
    : [hashItem(doc, frameId)];
}

const SCREEN_HASHERS: HashMap<ScreenEditOp> = {
  add_description: none,
  update_description: (doc, op) => [hashItem(doc, op.descriptionId)],
  delete_description: (doc, op) => [hashItem(doc, op.descriptionId)],
  add_state: none,
  update_state: (doc, op) => [hashItem(doc, op.stateId)],
  delete_state: (doc, op) => [hashItem(doc, op.stateId)],
  add_feature: none,
  update_feature: (doc, op) => [hashItem(doc, op.featureId)],
  add_acceptance: none,
  update_acceptance: (doc, op) => [hashItem(doc, op.acceptanceId)],
  delete_acceptance: (doc, op) => [hashItem(doc, op.acceptanceId)],
  add_node: (doc, op) => (op.start === true ? [hashStart(doc)] : []),
  update_node: (doc, op) => [hashItem(doc, op.nodeId)],
  move_node: (doc, op) => [hashItem(doc, op.nodeId)],
  set_click_action: (doc, op) => [hashItem(doc, op.nodeId)],
  set_start_screen: (doc, op) => [
    hashStart(doc),
    ...hashUnusableStart(doc, op.frameId),
  ],
  delete_nodes: (doc, op) => {
    const closure = [...collectDeleteClosure(doc, op.nodeIds)].sort();
    const seedKey = [...op.nodeIds].sort().join(',');
    return [
      [`${ConflictKeyPrefix.DeleteClosure}${seedKey}`, hashValue(closure)],
      ...closure.map((id) => hashItem(doc, id)),
    ];
  },
};

/** Y.Doc에서 제안의 모든 수정·삭제 대상(non-anchor 포함) 해시를 직접 계산한다 (W14-05 #8) */
export function computeProposalTargetHashes(
  doc: Y.Doc,
  payload: DocumentProposalOpsPayload,
): Record<string, string> {
  let entries: HashEntry[];
  switch (payload.kind) {
    case PlanningKind.enum.prd:
      entries = collectHashes(doc, payload.ops, PRD_HASHERS);
      break;
    case PlanningKind.enum.ia:
      entries = collectHashes(doc, payload.ops, IA_HASHERS);
      break;
    case PlanningKind.enum.policy:
      entries = collectHashes(doc, payload.ops, POLICY_HASHERS);
      break;
    case PlanningKind.enum.flow:
      entries = collectHashes(doc, payload.ops, FLOW_HASHERS);
      break;
    case PlanningKind.enum.screens:
      entries = collectHashes(doc, payload.ops, SCREEN_HASHERS);
      break;
  }
  return Object.fromEntries(entries);
}

/** 저장된 기준 해시와 현재 Y.Doc 대상 해시를 비교해 충돌 키 목록을 반환한다 (누락 시 충돌 처리) */
export function detectProposalConflicts(
  doc: Y.Doc,
  payload: DocumentProposalOpsPayload,
  baseHashesRaw: unknown,
): string[] {
  const current = computeProposalTargetHashes(doc, payload);
  const currentKeys = Object.keys(current);
  if (currentKeys.length === 0) {
    return [];
  }
  if (typeof baseHashesRaw !== 'object' || baseHashesRaw === null) {
    return currentKeys;
  }
  const baseHashes = baseHashesRaw as Record<string, unknown>;
  const conflicted = new Set<string>();
  for (const [key, currentHash] of Object.entries(current)) {
    if (baseHashes[key] !== currentHash) {
      conflicted.add(key);
    }
  }
  return [...conflicted];
}
