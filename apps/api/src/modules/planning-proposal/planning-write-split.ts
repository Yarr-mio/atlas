import { randomUUID } from 'node:crypto';
import {
  type DocumentProposalOpsPayload,
  type PlanningKind,
  type PlanningWritePolicy,
  ProposalOpKind,
  type ScreenEditOp,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { planningOpKinds } from '@/modules/planning-proposal/planning-op-changes.ts';
import type { CreatedRefs } from '@/modules/planning-proposal/planning-ops-common.ts';
import {
  type AnyPlanningOp,
  buildOpsPayload,
} from '@/modules/planning-proposal/planning-ops-dispatcher.ts';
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
  const sides = ops.map((op, index) => writeSideOf(policy, op, kinds[index]!));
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
