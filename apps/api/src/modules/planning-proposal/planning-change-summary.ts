import {
  prdBodyJson,
  prdSectionBody,
  readablePrdBody,
  selectPrdInfo,
  selectPrdSections,
} from '@polaris/doc-model';
import {
  type DocumentProposalChangeSummary,
  type DocumentProposalOpsPayload,
  PlanningKind,
  PRD_COLUMN_LABELS,
  PRD_INFO_LABELS,
  PRD_SECTIONS,
  type PrdColumn,
  type PrdEditOp,
  PrdSectionKey,
  ProposalOpKind,
  type ScreenEditOp,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { snapshotYdocItemFields } from '@/modules/document/ydoc-item-snapshot.ts';
import {
  editLabel,
  FLOW_SUMMARIES,
  IA_SUMMARIES,
  POLICY_SUMMARIES,
  runSummaryBuilders,
  SCREEN_SUMMARIES,
  type SummaryBuilder,
} from '@/modules/planning-proposal/planning-change-summary-extra.ts';
import {
  planningOpDetails,
  planningOpKinds,
} from '@/modules/planning-proposal/planning-op-changes.ts';
import { screenDeleteTotals } from '@/modules/planning-proposal/planning-screen-delete-totals.ts';
import { summarizeDeleteNodes } from '@/modules/planning-proposal/planning-screen-summary.ts';
import {
  clipSummary,
  itemLabelOf,
} from '@/modules/planning-proposal/planning-summary-text.ts';

const SectionMode = { Replace: 'replace' } as const;

export interface SummaryOptions {
  /** 펼쳐 볼 전 · 후 전체 내용도 담는다. 길어서 웹의 제안 검토에만 싣는다 */
  readonly withDetail?: boolean;
}

function sectionLabel(
  kind: ProposalOpKind,
  mode: Extract<PrdEditOp, { op: 'update_section' }>['mode'],
): string {
  if (kind !== ProposalOpKind.enum.edit) {
    return editLabel('PRD 절', kind, '작성');
  }
  return mode === SectionMode.Replace ? 'PRD 절 교체' : 'PRD 절에 내용 덧붙임';
}

const columnLabel = (column: string) =>
  PRD_COLUMN_LABELS[column as PrdColumn] ?? column;

/** 표 행의 칸을 한 줄로: `기능: 로그인, 설명: …`. 빈 칸은 뺀다 */
function rowText(
  columns: readonly string[],
  valueOf: (column: string) => unknown,
): string | undefined {
  return clipSummary(
    columns
      .flatMap((column) => {
        const text = clipSummary(valueOf(column));
        return text === undefined ? [] : [`${columnLabel(column)}: ${text}`];
      })
      .join(', '),
  );
}

const PRD_SUMMARIES: SummaryBuilder<PrdEditOp> = {
  set_info: (op, doc, kind) => ({
    label: `${editLabel('문서 정보', kind, '작성')} (${PRD_INFO_LABELS[op.field]})`,
    targetLabel: PRD_INFO_LABELS[op.field],
    before: clipSummary(selectPrdInfo(doc)[op.field]),
    after: clipSummary(op.value),
  }),
  update_section: (op, doc, kind) => {
    const section = selectPrdSections(doc).find((item) =>
      op.sectionId ? item.id === op.sectionId : item.key === op.sectionKey,
    );
    const parsedKey = PrdSectionKey.safeParse(section?.key ?? op.sectionKey);
    const body = section && prdSectionBody(doc, section.id);
    return {
      label: sectionLabel(kind, op.mode),
      targetLabel: parsedKey.success
        ? PRD_SECTIONS[parsedKey.data].title
        : op.sectionId,
      before: clipSummary(body && readablePrdBody(prdBodyJson(body))),
      after: clipSummary(op.text),
    };
  },
  add_row: ({ table, cells = {} }) => ({
    label: `PRD 표 행 추가 (${table})`,
    after: rowText(Object.keys(cells), (column) => cells[column]),
  }),
  update_row: ({ rowId, cells }, doc, kind) => {
    const fields = snapshotYdocItemFields(doc, rowId);
    const columns = Object.keys(cells);
    return {
      label: editLabel('PRD 표 행', kind),
      targetLabel: itemLabelOf(doc, rowId),
      before: rowText(columns, (column) => fields[column]),
      after: rowText(columns, (column) => cells[column]),
    };
  },
  delete_row: ({ rowId }, doc) => {
    const target = itemLabelOf(doc, rowId);
    return { label: 'PRD 표 행 삭제', targetLabel: target, before: target };
  },
};

function summarizeScreens(
  ops: readonly ScreenEditOp[],
  doc: Y.Doc,
  kinds: readonly ProposalOpKind[],
): DocumentProposalChangeSummary[] {
  const totals = screenDeleteTotals(doc, ops);
  return runSummaryBuilders(
    ops,
    { doc, kinds },
    {
      ...SCREEN_SUMMARIES,
      delete_nodes: (op) => summarizeDeleteNodes(op, doc, totals.get(op)),
    },
  );
}

function summarize(
  payload: DocumentProposalOpsPayload,
  doc: Y.Doc,
  kinds: readonly ProposalOpKind[],
): DocumentProposalChangeSummary[] {
  const ctx = { doc, kinds };
  switch (payload.kind) {
    case PlanningKind.enum.prd:
      return runSummaryBuilders(payload.ops, ctx, PRD_SUMMARIES);
    case PlanningKind.enum.ia:
      return runSummaryBuilders(payload.ops, ctx, IA_SUMMARIES);
    case PlanningKind.enum.policy:
      return runSummaryBuilders(payload.ops, ctx, POLICY_SUMMARIES);
    case PlanningKind.enum.flow:
      return runSummaryBuilders(payload.ops, ctx, FLOW_SUMMARIES);
    case PlanningKind.enum.screens:
      return summarizeScreens(payload.ops, doc, kinds);
  }
}

/** 제안 연산별 대상 이름 · 전/후 값 요약을 생성한다 (W14-05 #9) */
export function buildProposalChangeSummaries(
  payload: DocumentProposalOpsPayload,
  doc: Y.Doc,
  { withDetail = false }: SummaryOptions = {},
): DocumentProposalChangeSummary[] {
  const kinds = planningOpKinds(doc, payload);
  const summaries = summarize(payload, doc, kinds);
  if (!withDetail) {
    return summaries;
  }
  const details = planningOpDetails(doc, payload, kinds);
  return summaries.map((summary, index) => {
    const detail = details[index];
    return detail ? { ...summary, detail } : summary;
  });
}
