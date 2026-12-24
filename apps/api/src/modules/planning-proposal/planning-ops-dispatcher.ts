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
import type { PlanningOpApplyResult } from '@/modules/planning-proposal/planning-ops-common.ts';
import {
  applyFlowOps,
  flowTargetAnchorIds,
  summarizeFlowOps,
} from '@/modules/planning-proposal/planning-ops-flow.ts';
import {
  applyIaOps,
  iaTargetAnchorIds,
  summarizeIaOps,
} from '@/modules/planning-proposal/planning-ops-ia.ts';
import {
  applyPolicyOps,
  policyTargetAnchorIds,
  summarizePolicyOps,
} from '@/modules/planning-proposal/planning-ops-policy.ts';
import {
  applyPrdOps,
  prdTargetAnchorIds,
  summarizePrdOps,
} from '@/modules/planning-proposal/planning-ops-prd.ts';
import {
  applyScreenSpecOps,
  screenSpecTargetAnchorIds,
  summarizeScreenSpecOps,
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
  switch (payload.kind) {
    case PlanningKind.enum.prd:
      return applyPrdOps(doc, payload.ops);
    case PlanningKind.enum.ia:
      return applyIaOps(doc, payload.ops);
    case PlanningKind.enum.policy:
      return applyPolicyOps(doc, payload.ops);
    case PlanningKind.enum.flow:
      return applyFlowOps(doc, payload.ops);
    case PlanningKind.enum.screens:
      return applyScreenSpecOps(doc, payload.ops);
  }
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
): DocumentProposalChangeSummary[] {
  switch (payload.kind) {
    case PlanningKind.enum.prd:
      return summarizePrdOps(payload.ops);
    case PlanningKind.enum.ia:
      return summarizeIaOps(payload.ops);
    case PlanningKind.enum.policy:
      return summarizePolicyOps(payload.ops);
    case PlanningKind.enum.flow:
      return summarizeFlowOps(payload.ops);
    case PlanningKind.enum.screens:
      return summarizeScreenSpecOps(payload.ops);
  }
}
