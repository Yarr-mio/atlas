import {
  prdBodyJson,
  prdSectionBody,
  selectPrdInfo,
  selectPrdSections,
} from '@polaris/doc-model';
import {
  classifyPlanningOpKind,
  type DocumentProposalChangeSummary,
  type DocumentProposalOpsPayload,
  PlanningKind,
  PRD_INFO_LABELS,
  PRD_SECTIONS,
  type PrdEditOp,
  PrdSectionKey,
  type ScreenEditOp,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { snapshotYdocItemFields } from '@/modules/document/ydoc-item-snapshot.ts';
import {
  clipSummary,
  FLOW_SUMMARIES,
  IA_SUMMARIES,
  itemLabelOf,
  POLICY_SUMMARIES,
  runSummaryBuilders,
  SCREEN_SUMMARIES,
  summarizeCells,
} from '@/modules/planning-proposal/planning-change-summary-extra.ts';
import { screenDeleteTotals } from '@/modules/planning-proposal/planning-screen-delete-totals.ts';
import { summarizeDeleteNodes } from '@/modules/planning-proposal/planning-screen-summary.ts';

const SectionMode = { Replace: 'replace' } as const;

function extractBlocksText(nodes: readonly unknown[]): string {
  const parts: string[] = [];
  for (const raw of nodes) {
    if (typeof raw !== 'object' || raw === null) {
      continue;
    }
    const node = raw as { text?: unknown; content?: unknown };
    if (typeof node.text === 'string') {
      parts.push(node.text);
    }
    if (Array.isArray(node.content)) {
      parts.push(extractBlocksText(node.content));
    }
  }
  return parts.join(' ');
}

const PRD_SUMMARIES: {
  [K in PrdEditOp['op']]: (
    op: Extract<PrdEditOp, { op: K }>,
    doc: Y.Doc | undefined,
  ) => DocumentProposalChangeSummary;
} = {
  set_info: (op, doc) => ({
    opKind: classifyPlanningOpKind(op.op),
    label: `문서 정보 수정 (${PRD_INFO_LABELS[op.field]})`,
    targetLabel: PRD_INFO_LABELS[op.field],
    before: doc ? clipSummary(selectPrdInfo(doc)[op.field]) : undefined,
    after: clipSummary(op.value),
  }),
  update_section: (op, doc) => {
    const section = doc
      ? selectPrdSections(doc).find((s) =>
          op.sectionId ? s.id === op.sectionId : s.key === op.sectionKey,
        )
      : undefined;
    const parsedKey = PrdSectionKey.safeParse(section?.key ?? op.sectionKey);
    const body = doc && section ? prdSectionBody(doc, section.id) : null;
    return {
      opKind: classifyPlanningOpKind(op.op),
      label: `PRD 절 ${op.mode === SectionMode.Replace ? '교체' : '추가'}`,
      targetLabel: parsedKey.success
        ? PRD_SECTIONS[parsedKey.data].title
        : op.sectionId,
      before: body
        ? clipSummary(extractBlocksText(prdBodyJson(body)))
        : undefined,
      after: clipSummary(op.text),
    };
  },
  add_row: (op) => ({
    opKind: classifyPlanningOpKind(op.op),
    label: `PRD 표 행 추가 (${op.table})`,
    after: summarizeCells(op.cells),
  }),
  update_row: (op, doc) => {
    const fields = doc ? snapshotYdocItemFields(doc, op.rowId) : {};
    const before = clipSummary(
      Object.keys(op.cells)
        .map((k) => {
          const val = fields[k];
          return `${k}: ${typeof val === 'string' ? val : ''}`;
        })
        .join(', '),
    );
    return {
      opKind: classifyPlanningOpKind(op.op),
      label: 'PRD 표 행 수정',
      targetLabel: itemLabelOf(doc, op.rowId),
      before,
      after: summarizeCells(op.cells),
    };
  },
  delete_row: (op, doc) => {
    const target = itemLabelOf(doc, op.rowId);
    return {
      opKind: classifyPlanningOpKind(op.op),
      label: 'PRD 표 행 삭제',
      targetLabel: target,
      before: target,
    };
  },
};

function summarizeScreens(
  ops: readonly ScreenEditOp[],
  doc: Y.Doc | undefined,
): DocumentProposalChangeSummary[] {
  if (!doc) {
    return runSummaryBuilders(ops, doc, SCREEN_SUMMARIES);
  }
  const totals = screenDeleteTotals(doc, ops);
  return runSummaryBuilders(ops, doc, {
    ...SCREEN_SUMMARIES,
    delete_nodes: (op) => summarizeDeleteNodes(op, doc, totals.get(op)),
  });
}

/** 제안 연산별 대상 이름 · 전/후 값 요약을 생성한다 (W14-05 #9) */
export function buildProposalChangeSummaries(
  payload: DocumentProposalOpsPayload,
  doc?: Y.Doc,
): DocumentProposalChangeSummary[] {
  switch (payload.kind) {
    case PlanningKind.enum.prd:
      return runSummaryBuilders(payload.ops, doc, PRD_SUMMARIES);
    case PlanningKind.enum.ia:
      return runSummaryBuilders(payload.ops, doc, IA_SUMMARIES);
    case PlanningKind.enum.policy:
      return runSummaryBuilders(payload.ops, doc, POLICY_SUMMARIES);
    case PlanningKind.enum.flow:
      return runSummaryBuilders(payload.ops, doc, FLOW_SUMMARIES);
    case PlanningKind.enum.screens:
      return summarizeScreens(payload.ops, doc);
  }
}
