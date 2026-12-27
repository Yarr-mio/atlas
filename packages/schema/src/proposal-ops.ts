import { z } from 'zod';
import { FlowStepType } from './flow.ts';
import { IaLinkDirection, IaNodeKind } from './ia.ts';
import { PrdInfoField } from './prd.ts';
import { PrdTableKey } from './prd-table.ts';
import { PlanningKind } from './project.ts';
import {
  refineScreenCanvasOp,
  ScreenCanvasEditOpOptions,
} from './screen-canvas-ops.ts';
import {
  AcceptanceFields,
  FeatureSpecFields,
  ScreenStateKind,
} from './screen-spec.ts';

export { ScreenCanvasEditOp } from './screen-canvas-ops.ts';

export const PLANNING_OPS_MAX = 50;

export const ProposalOpKind = z.enum(['create', 'edit', 'delete']);
export type ProposalOpKind = z.infer<typeof ProposalOpKind>;

/** 작업 op 이름 → 생성 / 수정 / 삭제 분류(4단 정책 판정용) */
export function classifyPlanningOpKind(op: string): ProposalOpKind {
  if (op.startsWith('add_')) {
    return ProposalOpKind.enum.create;
  }
  if (op.startsWith('delete_')) {
    return ProposalOpKind.enum.delete;
  }
  return ProposalOpKind.enum.edit;
}

const PointSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});

const TextCellsSchema = z.record(z.string(), z.string());

export const PrdEditOp = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('set_info'),
    field: PrdInfoField,
    value: z.string(),
  }),
  z.object({
    op: z.literal('update_section'),
    sectionId: z.uuid().optional(),
    sectionKey: z.string().min(1).optional(),
    mode: z.enum(['append', 'replace']),
    text: z.string(),
  }),
  z.object({
    op: z.literal('add_row'),
    table: PrdTableKey,
    cells: TextCellsSchema.optional(),
  }),
  z.object({
    op: z.literal('update_row'),
    rowId: z.uuid(),
    cells: TextCellsSchema,
  }),
  z.object({ op: z.literal('delete_row'), rowId: z.uuid() }),
]);
export type PrdEditOp = z.infer<typeof PrdEditOp>;

export const IaEditOp = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('add_node'),
    parentId: z.uuid().nullable(),
    title: z.string().min(1),
    kind: IaNodeKind.optional(),
  }),
  z.object({
    op: z.literal('update_node'),
    nodeId: z.uuid(),
    title: z.string().min(1).optional(),
    kind: IaNodeKind.optional(),
    parentId: z.uuid().nullable().optional(),
  }),
  z.object({ op: z.literal('delete_node'), nodeId: z.uuid() }),
  z.object({
    op: z.literal('add_link'),
    fromId: z.uuid(),
    toId: z.uuid(),
    title: z.string().optional(),
    direction: IaLinkDirection.optional(),
  }),
  z.object({
    op: z.literal('update_link'),
    linkId: z.uuid(),
    title: z.string().optional(),
    direction: IaLinkDirection.optional(),
    fromId: z.uuid().optional(),
    toId: z.uuid().optional(),
  }),
  z.object({ op: z.literal('delete_link'), linkId: z.uuid() }),
]);
export type IaEditOp = z.infer<typeof IaEditOp>;

export const PolicyEditOp = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('add_table'),
    title: z.string().min(1),
    at: PointSchema.optional(),
  }),
  z.object({
    op: z.literal('update_table'),
    tableId: z.uuid(),
    title: z.string().min(1).optional(),
  }),
  z.object({ op: z.literal('delete_table'), tableId: z.uuid() }),
  z.object({
    op: z.literal('add_column'),
    tableId: z.uuid(),
    title: z.string().min(1),
  }),
  z.object({
    op: z.literal('rename_column'),
    columnId: z.uuid(),
    title: z.string().min(1),
  }),
  z.object({ op: z.literal('delete_column'), columnId: z.uuid() }),
  z.object({
    op: z.literal('add_row'),
    tableId: z.uuid(),
    cells: TextCellsSchema.optional(),
  }),
  z.object({
    op: z.literal('set_cell'),
    rowId: z.uuid(),
    columnId: z.uuid(),
    value: z.string(),
  }),
  z.object({ op: z.literal('delete_row'), rowId: z.uuid() }),
  z.object({
    op: z.literal('add_relation'),
    fromRowId: z.uuid(),
    toRowId: z.uuid(),
    label: z.string().optional(),
  }),
  z.object({ op: z.literal('delete_relation'), relationId: z.uuid() }),
]);
export type PolicyEditOp = z.infer<typeof PolicyEditOp>;

export const FlowEditOp = z.discriminatedUnion('op', [
  z.object({ op: z.literal('add_flow'), title: z.string().min(1).optional() }),
  z.object({
    op: z.literal('update_flow'),
    flowId: z.uuid(),
    title: z.string().min(1).optional(),
    purpose: z.string().optional(),
    role: z.string().optional(),
    startCondition: z.string().optional(),
  }),
  z.object({ op: z.literal('delete_flow'), flowId: z.uuid() }),
  z.object({
    op: z.literal('add_step'),
    flowId: z.uuid(),
    stepType: FlowStepType,
    title: z.string().optional(),
    at: PointSchema.optional(),
  }),
  z.object({
    op: z.literal('update_label'),
    itemId: z.uuid(),
    label: z.string(),
  }),
  z.object({
    op: z.literal('add_edge'),
    fromStepId: z.uuid(),
    toStepId: z.uuid(),
    label: z.string().optional(),
  }),
  z.object({
    op: z.literal('add_note'),
    flowId: z.uuid(),
    kind: z.enum(['flow_text', 'flow_memo']),
    text: z.string(),
    at: PointSchema.optional(),
  }),
  z.object({
    op: z.literal('delete_items'),
    itemIds: z.array(z.uuid()).min(1),
  }),
]);
export type FlowEditOp = z.infer<typeof FlowEditOp>;

const FeaturePatchSchema = FeatureSpecFields.partial();
const AcceptancePatchSchema = AcceptanceFields.partial();

export const ScreenSpecEditOp = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('add_description'),
    targetNodeId: z.uuid(),
    title: z.string(),
    body: z.string(),
  }),
  z.object({
    op: z.literal('update_description'),
    descriptionId: z.uuid(),
    title: z.string().optional(),
    body: z.string().optional(),
  }),
  z.object({ op: z.literal('delete_description'), descriptionId: z.uuid() }),
  z.object({
    op: z.literal('add_state'),
    ownerNodeId: z.uuid(),
    name: z.string(),
    kind: ScreenStateKind,
  }),
  z.object({
    op: z.literal('update_state'),
    stateId: z.uuid(),
    name: z.string().optional(),
    kind: ScreenStateKind.optional(),
  }),
  z.object({ op: z.literal('delete_state'), stateId: z.uuid() }),
  z.object({
    op: z.literal('add_feature'),
    targetId: z.uuid(),
    fields: FeaturePatchSchema,
  }),
  z.object({
    op: z.literal('update_feature'),
    featureId: z.uuid(),
    fields: FeaturePatchSchema,
  }),
  z.object({
    op: z.literal('add_acceptance'),
    featureId: z.uuid(),
    fields: AcceptanceFields,
  }),
  z.object({
    op: z.literal('update_acceptance'),
    acceptanceId: z.uuid(),
    fields: AcceptancePatchSchema,
  }),
  z.object({ op: z.literal('delete_acceptance'), acceptanceId: z.uuid() }),
]);
export type ScreenSpecEditOp = z.infer<typeof ScreenSpecEditOp>;

export const ScreenEditOp = z
  .discriminatedUnion('op', [
    ...ScreenSpecEditOp.options,
    ...ScreenCanvasEditOpOptions,
  ])
  .superRefine(refineScreenCanvasOp);
export type ScreenEditOp = z.infer<typeof ScreenEditOp>;

export const DocumentProposalOpsPayload = z.discriminatedUnion('kind', [
  z.object({
    version: z.literal(1),
    kind: z.literal(PlanningKind.enum.prd),
    ops: z.array(PrdEditOp).min(1).max(PLANNING_OPS_MAX),
  }),
  z.object({
    version: z.literal(1),
    kind: z.literal(PlanningKind.enum.ia),
    ops: z.array(IaEditOp).min(1).max(PLANNING_OPS_MAX),
  }),
  z.object({
    version: z.literal(1),
    kind: z.literal(PlanningKind.enum.policy),
    ops: z.array(PolicyEditOp).min(1).max(PLANNING_OPS_MAX),
  }),
  z.object({
    version: z.literal(1),
    kind: z.literal(PlanningKind.enum.flow),
    ops: z.array(FlowEditOp).min(1).max(PLANNING_OPS_MAX),
  }),
  z.object({
    version: z.literal(1),
    kind: z.literal(PlanningKind.enum.screens),
    ops: z.array(ScreenEditOp).min(1).max(PLANNING_OPS_MAX),
  }),
]);
export type DocumentProposalOpsPayload = z.infer<
  typeof DocumentProposalOpsPayload
>;
