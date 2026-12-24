import {
  classifyPlanningOpKind,
  type DocumentProposalChangeSummary,
  type DocumentProposalOpsPayload,
  type FlowEditOp,
  type IaEditOp,
  PlanningKind,
  PlanningWritePolicy,
  type PolicyEditOp,
  type PrdEditOp,
  ProposalOpKind,
  type ScreenSpecEditOp,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { attachAfterFieldSnapshots } from '@/modules/document/ydoc-item-snapshot.ts';
import { buildProposalChangeSummaries } from '@/modules/planning-proposal/planning-change-summary.ts';
import type { PlanningOpApplyResult } from '@/modules/planning-proposal/planning-ops-common.ts';
import {
  applyFlowOps,
  flowTargetAnchorIds,
} from '@/modules/planning-proposal/planning-ops-flow.ts';
import {
  applyIaOps,
  iaTargetAnchorIds,
} from '@/modules/planning-proposal/planning-ops-ia.ts';
import {
  applyPolicyOps,
  policyTargetAnchorIds,
} from '@/modules/planning-proposal/planning-ops-policy.ts';
import {
  applyPrdOps,
  prdTargetAnchorIds,
} from '@/modules/planning-proposal/planning-ops-prd.ts';
import {
  applyScreenSpecOps,
  screenSpecTargetAnchorIds,
} from '@/modules/planning-proposal/planning-ops-screens.ts';

export type AnyPlanningOp =
  PrdEditOp | IaEditOp | PolicyEditOp | FlowEditOp | ScreenSpecEditOp;

/** 4단 정책에 따라 단일 연산이 바로 반영되는지 판정한다 */
export function isDirectAllowed(
  policy: PlanningWritePolicy,
  opName: string,
): boolean {
  const isCreate =
    classifyPlanningOpKind(opName) === ProposalOpKind.enum.create;
  switch (policy) {
    case PlanningWritePolicy.enum.propose_all:
      return false;
    case PlanningWritePolicy.enum.propose_edits:
      return isCreate;
    case PlanningWritePolicy.enum.propose_creates:
      return !isCreate;
    case PlanningWritePolicy.enum.direct_all:
      return true;
  }
}

/** 혼합 요청을 바로 반영 허용분과 제안 대상으로 분리한다 */
export function partitionPlanningOps<T extends { op: string }>(
  policy: PlanningWritePolicy,
  ops: readonly T[],
): { directOps: T[]; proposedOps: T[] } {
  const directOps: T[] = [];
  const proposedOps: T[] = [];
  for (const op of ops) {
    if (isDirectAllowed(policy, op.op)) {
      directOps.push(op);
    } else {
      proposedOps.push(op);
    }
  }
  return { directOps, proposedOps };
}

export function buildOpsPayload(
  kind: PlanningKind,
  ops: readonly AnyPlanningOp[],
): DocumentProposalOpsPayload {
  return { version: 1, kind, ops } as DocumentProposalOpsPayload;
}

export function applyPlanningPayload(
  doc: Y.Doc,
  payload: DocumentProposalOpsPayload,
): PlanningOpApplyResult {
  let result: PlanningOpApplyResult;
  switch (payload.kind) {
    case PlanningKind.enum.prd:
      result = applyPrdOps(doc, payload.ops);
      break;
    case PlanningKind.enum.ia:
      result = applyIaOps(doc, payload.ops);
      break;
    case PlanningKind.enum.policy:
      result = applyPolicyOps(doc, payload.ops);
      break;
    case PlanningKind.enum.flow:
      result = applyFlowOps(doc, payload.ops);
      break;
    case PlanningKind.enum.screens:
      result = applyScreenSpecOps(doc, payload.ops);
      break;
  }
  return {
    createdIds: result.createdIds,
    inverseOps: attachAfterFieldSnapshots(doc, result.inverseOps),
  };
}

export function planningTargetAnchorIds(
  doc: Y.Doc,
  payload: DocumentProposalOpsPayload,
): string[] {
  switch (payload.kind) {
    case PlanningKind.enum.prd:
      return prdTargetAnchorIds(doc, payload.ops);
    case PlanningKind.enum.ia:
      return iaTargetAnchorIds(payload.ops);
    case PlanningKind.enum.policy:
      return policyTargetAnchorIds(payload.ops);
    case PlanningKind.enum.flow:
      return flowTargetAnchorIds(payload.ops);
    case PlanningKind.enum.screens:
      return screenSpecTargetAnchorIds(payload.ops);
  }
}

export function summarizePlanningPayload(
  payload: DocumentProposalOpsPayload,
  doc?: Y.Doc,
): DocumentProposalChangeSummary[] {
  return buildProposalChangeSummaries(payload, doc);
}
