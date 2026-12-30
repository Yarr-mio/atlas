import { randomUUID } from 'node:crypto';
import {
  type DocumentProposalOpsPayload,
  type PlanningKind,
  type PlanningWritePolicy,
  ProposalOpKind,
  type ScreenEditOp,
} from '@polaris/schema';
import { screenFrameOf, selectScreenNodes } from '@polaris/doc-model';
import type * as Y from 'yjs';
import { planningOpKinds } from '@/modules/planning-proposal/planning-op-changes.ts';
import type { CreatedRefs } from '@/modules/planning-proposal/planning-ops-common.ts';
import {
  type AnyPlanningOp,
  buildOpsPayload,
} from '@/modules/planning-proposal/planning-ops-dispatcher.ts';
import {
  currentStartFrameId,
  isTopLevelFrameId,
} from '@/modules/planning-proposal/planning-ops-screen-closure.ts';
import type { ProposedPayload } from '@/modules/planning-proposal/planning-stage-clone.ts';
import {
  createsGoDirect,
  editsGoDirect,
} from '@/modules/project/project-settings.ts';

const WriteSide = {
  Direct: 'direct',
  Proposed: 'proposed',
  /** 화면은 바로 만들고 시작 화면 지정만 제안한다 */
  StartProposed: 'start_proposed',
} as const;
type WriteSide = (typeof WriteSide)[keyof typeof WriteSide];

const SET_START = 'set_start_screen';
const SET_CLICK = 'set_click_action';
const MOVE_NODE = 'move_node';

/** 같은 요청에서 바로 만들 화면을 시작 화면으로 지정하는 제안. 화면 id는 만든 뒤에야 정해진다 */
export interface PendingStartOp {
  readonly op: typeof SET_START;
  readonly frameRef: string;
}
export type ProposedOp = AnyPlanningOp | PendingStartOp;

/** 바로 반영할 연산과 제안으로 받을 연산 */
export interface PlanningWriteSplit {
  /** 요청한 연산마다 어느 쪽인지 */
  readonly sides: readonly WriteSide[];
  readonly directOps: readonly AnyPlanningOp[];
  readonly proposedOps: readonly ProposedOp[];
}

type AddNodeOp = Extract<ScreenEditOp, { op: 'add_node' }>;

const isStartFrame = (op: AnyPlanningOp): op is AddNodeOp =>
  'start' in op && op.start === true;

function writeSideOf(
  policy: PlanningWritePolicy,
  op: AnyPlanningOp,
  kind: ProposalOpKind,
): WriteSide {
  const isCreateDirect = createsGoDirect(policy);
  const isDirect =
    kind === ProposalOpKind.enum.create
      ? isCreateDirect
      : editsGoDirect(policy);
  // 있던 시작 화면을 바꾸는 새 화면: 만들기는 추가, 지정은 수정이다. 만들기가 제안이면 지정도 따라간다
  if (isStartFrame(op) && isDirect !== isCreateDirect) {
    return isCreateDirect ? WriteSide.StartProposed : WriteSide.Proposed;
  }
  return isDirect ? WriteSide.Direct : WriteSide.Proposed;
}

/** 시작 화면이 없는데 해제하는 연산은 바뀌는 것이 없어 검토할 것도 없다. 모두 제안하는 정책만 따른다 */
const emptyClearSide = (policy: PlanningWritePolicy): WriteSide =>
  createsGoDirect(policy) || editsGoDirect(policy)
    ? WriteSide.Direct
    : WriteSide.Proposed;

const isEmptyClear = (doc: Y.Doc, op: AnyPlanningOp): boolean =>
  op.op === SET_START &&
  op.frameId === null &&
  currentStartFrameId(doc) === null;

/** 앞선 제안을 기다릴 때: 시작 화면으로 만드는 화면은 지정만 기다리면 된다 */
const waitingSide = (op: AnyPlanningOp): WriteSide =>
  isStartFrame(op) ? WriteSide.StartProposed : WriteSide.Proposed;

const changesStart = (op: AnyPlanningOp): boolean =>
  op.op === SET_START || isStartFrame(op);

/** 지금 문서에서는 할 수 없는지: 시작 화면과 이동할 화면은 최상위 프레임, 클릭 동작은 프레임 안의 노드여야 한다 */
function isBlockedNow(doc: Y.Doc, op: AnyPlanningOp): boolean {
  if (op.op === SET_START) {
    return op.frameId !== null && !isTopLevelFrameId(doc, op.frameId);
  }
  return (
    op.op === SET_CLICK &&
    (screenFrameOf(selectScreenNodes(doc), op.nodeId) === null ||
      (op.target !== undefined && !isTopLevelFrameId(doc, op.target)))
  );
}

/**
 * 앞선 연산이 제안되면 그 결과에 기대는 연산도 함께 제안한다.
 * 먼저 반영하면 순서가 뒤집혀 요청 전체가 거절되거나 마지막에 정한 시작 화면이 달라진다
 */
function keepOrder(
  doc: Y.Doc,
  ops: readonly AnyPlanningOp[],
  sides: readonly WriteSide[],
): WriteSide[] {
  let isStartWaiting = false;
  let isMoveWaiting = false;
  return ops.map((op, index) => {
    const side = sides[index]!;
    const isWaiting =
      (isStartWaiting && changesStart(op)) ||
      (isMoveWaiting && isBlockedNow(doc, op));
    const next =
      isWaiting && side === WriteSide.Direct ? waitingSide(op) : side;
    if (next !== WriteSide.Direct) {
      isStartWaiting ||= changesStart(op);
      isMoveWaiting ||= op.op === MOVE_NODE;
    }
    return next;
  });
}

interface SplitOp {
  readonly direct?: AnyPlanningOp;
  readonly proposed?: ProposedOp;
}

function splitOp(op: AnyPlanningOp, side: WriteSide): SplitOp {
  if (side === WriteSide.StartProposed && isStartFrame(op)) {
    const frameRef = op.ref ?? randomUUID();
    return {
      direct: { ...op, ref: frameRef, start: false },
      proposed: { op: SET_START, frameRef },
    };
  }
  return side === WriteSide.Direct ? { direct: op } : { proposed: op };
}

/**
 * 혼합 요청을 이 문서의 지금 상태로 바로 반영분과 제안분으로 나눈다.
 * ref로 이어지는 연산은 모두 노드 추가라 늘 같은 쪽으로 간다
 */
export function partitionPlanningOps(
  doc: Y.Doc,
  policy: PlanningWritePolicy,
  payload: DocumentProposalOpsPayload,
): PlanningWriteSplit {
  const kinds = planningOpKinds(doc, payload);
  const ops: readonly AnyPlanningOp[] = payload.ops;
  const sides = keepOrder(
    doc,
    ops,
    ops.map((op, index) =>
      isEmptyClear(doc, op)
        ? emptyClearSide(policy)
        : writeSideOf(policy, op, kinds[index]!),
    ),
  );
  const parts = ops.map((op, index) => splitOp(op, sides[index]!));
  return {
    sides,
    directOps: parts.flatMap(({ direct }) => (direct ? [direct] : [])),
    proposedOps: parts.flatMap(({ proposed }) => (proposed ? [proposed] : [])),
  };
}

/** 바로 만든 화면의 id를 채워 저장할 수 있는 제안 연산으로 바꾼다 */
export function resolveProposedOps(
  ops: readonly ProposedOp[],
  createdRefs: CreatedRefs,
): AnyPlanningOp[] {
  return ops.map((op) => {
    if (!('frameRef' in op)) {
      return op;
    }
    const frameId = createdRefs.get(op.frameRef);
    if (frameId === undefined) {
      throw new Error(`바로 만든 화면을 찾을 수 없습니다(${op.frameRef})`);
    }
    return { op: SET_START, frameId };
  });
}

/** 사본으로 나눈 뒤 쓰기 직전에 누가 빈 곳을 채우거나 비워 나눈 결과가 달라졌다. 다시 나눠야 한다 */
export class PlanningSplitChangedError extends Error {
  constructor() {
    super('쓰기 직전에 문서가 바뀌어 바로 반영분을 다시 나눠야 합니다');
  }
}

/** 처음 나눈 결과와 다르면 던진다 */
function assertSplitUnchanged(
  { sides }: PlanningWriteSplit,
  current: PlanningWriteSplit,
): void {
  if (sides.some((side, index) => side !== current.sides[index])) {
    throw new PlanningSplitChangedError();
  }
}

export interface SplitPayloads {
  readonly directPayload: DocumentProposalOpsPayload | null;
  readonly proposedPayload: ProposedPayload | null;
  /** 열린 문서에 쓰기 직전에 부른다. 다시 나눈 결과가 다르면 던져 아무것도 쓰지 않는다 */
  readonly assertWritable: (doc: Y.Doc) => void;
}

/** 이 문서의 지금 상태로 바로 반영할 내용과 제안할 내용을 만든다 */
export function splitPlanningWrite(
  doc: Y.Doc,
  policy: PlanningWritePolicy,
  { kind, ops }: { kind: PlanningKind; ops: readonly AnyPlanningOp[] },
): SplitPayloads {
  const payload = buildOpsPayload(kind, ops);
  const split = partitionPlanningOps(doc, policy, payload);
  const { directOps, proposedOps } = split;
  return {
    directPayload:
      directOps.length > 0 ? buildOpsPayload(kind, directOps) : null,
    proposedPayload:
      proposedOps.length > 0
        ? (createdRefs) =>
            buildOpsPayload(kind, resolveProposedOps(proposedOps, createdRefs))
        : null,
    assertWritable: (current) =>
      assertSplitUnchanged(
        split,
        partitionPlanningOps(current, policy, payload),
      ),
  };
}
