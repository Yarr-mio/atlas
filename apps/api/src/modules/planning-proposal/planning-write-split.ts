import {
  type DocumentProposalOpsPayload,
  PlanningWritePolicy,
  ProposalOpKind,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { planningOpKinds } from '@/modules/planning-proposal/planning-op-changes.ts';
import type { AnyPlanningOp } from '@/modules/planning-proposal/planning-ops-dispatcher.ts';
import {
  createsGoDirect,
  editsGoDirect,
} from '@/modules/project/project-settings.ts';

/** 바로 반영할 연산과 제안으로 받을 연산 */
export interface PlanningWriteSplit {
  readonly directOps: AnyPlanningOp[];
  readonly proposedOps: AnyPlanningOp[];
}

const isStartFrame = (op: AnyPlanningOp) => 'start' in op && op.start === true;

/** 시작 화면으로 만드는 프레임(#28)은 생성과 수정이 섞여 모두 바로 반영일 때만 바로 넣는다 */
function isDirectAllowed(
  policy: PlanningWritePolicy,
  op: AnyPlanningOp,
  kind: ProposalOpKind,
): boolean {
  if (isStartFrame(op)) {
    return policy === PlanningWritePolicy.enum.direct_all;
  }
  return kind === ProposalOpKind.enum.create
    ? createsGoDirect(policy)
    : editsGoDirect(policy);
}

function opRefs(op: AnyPlanningOp): string[] {
  const { ref, parentRef, clickTargetRef } = op as Record<string, unknown>;
  return [ref, parentRef, clickTargetRef].filter(
    (value): value is string => typeof value === 'string',
  );
}

/** 제안으로 가는 연산과 ref로 이어진 연산도 제안에 묶는다 */
function withLinkedOps(
  ops: readonly AnyPlanningOp[],
  proposed: ReadonlySet<AnyPlanningOp>,
): ReadonlySet<AnyPlanningOp> {
  const refs = new Set([...proposed].flatMap(opRefs));
  const linked = ops.filter(
    (op) => !proposed.has(op) && opRefs(op).some((ref) => refs.has(ref)),
  );
  return linked.length === 0
    ? proposed
    : withLinkedOps(ops, new Set([...proposed, ...linked]));
}

/** 혼합 요청을 이 문서의 지금 상태로 바로 반영분과 제안분으로 나눈다(ref 연결은 함께 간다) */
export function partitionPlanningOps(
  doc: Y.Doc,
  policy: PlanningWritePolicy,
  payload: DocumentProposalOpsPayload,
): PlanningWriteSplit {
  const kinds = planningOpKinds(doc, payload);
  const ops: readonly AnyPlanningOp[] = payload.ops;
  const proposed = withLinkedOps(
    ops,
    new Set(
      ops.filter((op, index) => !isDirectAllowed(policy, op, kinds[index]!)),
    ),
  );
  return {
    directOps: ops.filter((op) => !proposed.has(op)),
    proposedOps: ops.filter((op) => proposed.has(op)),
  };
}

/** 사본으로 나눈 뒤 쓰기 직전에 누가 빈 곳을 채우거나 비워 나눈 결과가 달라졌다. 다시 나눠야 한다 */
export class PlanningSplitChangedError extends Error {
  constructor() {
    super('쓰기 직전에 문서가 바뀌어 바로 반영분을 다시 나눠야 합니다');
  }
}

/** 열린 문서에 쓰기 직전에 부른다. 처음 나눈 결과와 다르면 던져 아무것도 쓰지 않는다 */
export function assertSplitUnchanged(
  { directOps }: PlanningWriteSplit,
  current: PlanningWriteSplit,
): void {
  const isSame =
    directOps.length === current.directOps.length &&
    directOps.every((op, index) => op === current.directOps[index]);
  if (!isSame) {
    throw new PlanningSplitChangedError();
  }
}
