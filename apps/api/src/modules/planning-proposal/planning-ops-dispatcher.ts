import {
  type DocumentProposalChangeSummary,
  type DocumentProposalOpsPayload,
  type FlowEditOp,
  type IaEditOp,
  PlanningKind,
  type PolicyEditOp,
  type PrdEditOp,
  type ScreenEditOp,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  attachAfterFieldSnapshots,
  compactYdocInverseOps,
} from '@/modules/document/ydoc-item-snapshot.ts';
import {
  buildProposalChangeSummaries,
  type SummaryOptions,
} from '@/modules/planning-proposal/planning-change-summary.ts';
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
  PrdEditOp | IaEditOp | PolicyEditOp | FlowEditOp | ScreenEditOp;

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
    createdRefs: result.createdRefs,
    inverseOps: attachAfterFieldSnapshots(
      doc,
      compactYdocInverseOps(result.inverseOps),
    ),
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
  doc: Y.Doc,
  options?: SummaryOptions,
): DocumentProposalChangeSummary[] {
  return buildProposalChangeSummaries(payload, doc, options);
}
