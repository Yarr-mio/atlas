import {
  classifyPlanningOpKind,
  type DocumentProposalChangeSummary,
  ProposalOpKind,
  type ScreenCanvasEditOp,
  ScreenClickAction,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { snapshotYdocItemFields } from '@/modules/document/ydoc-item-snapshot.ts';
import { currentStartFrameId } from '@/modules/planning-proposal/planning-ops-screen-closure.ts';

const MAX_SNIPPET_LEN = 120;
const SHORT_ID_LEN = 8;

type CanvasSummaryBuilder = {
  [K in ScreenCanvasEditOp['op']]: (
    op: Extract<ScreenCanvasEditOp, { op: K }>,
    doc: Y.Doc | undefined,
  ) => DocumentProposalChangeSummary;
};

function clip(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const text = value.replace(/\s+/g, ' ').trim();
  if (!text) {
    return undefined;
  }
  return text.length > MAX_SNIPPET_LEN
    ? `${text.slice(0, MAX_SNIPPET_LEN - 1)}…`
    : text;
}

function labelOf(doc: Y.Doc | undefined, id: string): string {
  if (!doc) {
    return id.slice(0, SHORT_ID_LEN);
  }
  const fields = snapshotYdocItemFields(doc, id);
  return (
    clip(fields.title ?? fields.name ?? fields.text ?? fields.code) ??
    id.slice(0, SHORT_ID_LEN)
  );
}

function formatVal(value: unknown): string {
  if (value === null || value === undefined) {
    return '없음';
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return JSON.stringify(value);
}

function rectText(rect: {
  x: number;
  y: number;
  width: number;
  height: number;
}) {
  return `(${rect.x}, ${rect.y}, ${rect.width}×${rect.height})`;
}

function parentLabel(doc: Y.Doc | undefined, parent: unknown): string {
  return typeof parent === 'string' ? labelOf(doc, parent) : 'root';
}

function summarizeUpdateDiff(
  op: Extract<ScreenCanvasEditOp, { op: 'update_node' }>,
  doc: Y.Doc | undefined,
): { before?: string; after?: string } {
  const prev = doc ? snapshotYdocItemFields(doc, op.nodeId) : {};
  const entries = [
    ...Object.entries(op.rect ?? {}),
    ...Object.entries(op.patch ?? {}),
  ].filter(([, value]) => value !== undefined);
  if (entries.length === 0) {
    return {};
  }
  return {
    before: doc
      ? clip(
          entries.map(([key]) => `${key}: ${formatVal(prev[key])}`).join(', '),
        )
      : undefined,
    after: clip(
      entries.map(([key, value]) => `${key}: ${formatVal(value)}`).join(', '),
    ),
  };
}

function clickText(
  doc: Y.Doc | undefined,
  action: unknown,
  target: unknown,
): string {
  if (
    action === ScreenClickAction.enum.navigate &&
    typeof target === 'string'
  ) {
    return `navigate → ${labelOf(doc, target)}`;
  }
  return typeof action === 'string' ? action : 'none';
}

function deleteLabel(requested: number, total: number): string {
  const extra = total - requested;
  if (extra > 0) {
    return `캔버스 노드 ${requested}건 삭제 (하위·설명 ${extra}건 포함, 총 ${total}건)`;
  }
  return `캔버스 노드 ${total}건 삭제`;
}

/** total은 같은 제안의 앞선 연산을 반영한 건수(screenDeleteTotals) */
export function summarizeDeleteNodes(
  op: Extract<ScreenCanvasEditOp, { op: 'delete_nodes' }>,
  doc: Y.Doc | undefined,
  total: number = op.nodeIds.length,
): DocumentProposalChangeSummary {
  return {
    opKind: classifyPlanningOpKind(op.op),
    label: deleteLabel(op.nodeIds.length, total),
    targetLabel: op.nodeIds.map((id) => labelOf(doc, id)).join(', '),
  };
}

export const SCREEN_CANVAS_SUMMARIES: CanvasSummaryBuilder = {
  add_node: (op) => {
    const startTag = op.start === true ? ' · 시작 화면' : '';
    const title = clip(op.name ?? op.text ?? op.screenId);
    const parts = [title, rectText(op.rect)].filter(Boolean);
    return {
      opKind:
        op.start === true
          ? ProposalOpKind.enum.edit
          : classifyPlanningOpKind(op.op),
      label: `캔버스 노드 추가 (${op.type})${startTag}`,
      after: clip(parts.join(' · ')),
    };
  },
  update_node: (op, doc) => {
    const diff = summarizeUpdateDiff(op, doc);
    return {
      opKind: classifyPlanningOpKind(op.op),
      label: '캔버스 노드 수정',
      targetLabel: labelOf(doc, op.nodeId),
      ...diff,
    };
  },
  move_node: (op, doc) => {
    const prevParent = doc
      ? snapshotYdocItemFields(doc, op.nodeId).parent
      : undefined;
    const indexTag = op.index !== undefined ? ` (index ${op.index})` : '';
    return {
      opKind: classifyPlanningOpKind(op.op),
      label: '캔버스 노드 이동',
      targetLabel: labelOf(doc, op.nodeId),
      before: doc ? parentLabel(doc, prevParent) : undefined,
      after: `${parentLabel(doc, op.parent)}${indexTag}`,
    };
  },
  set_click_action: (op, doc) => {
    const prev = doc ? snapshotYdocItemFields(doc, op.nodeId) : {};
    return {
      opKind: classifyPlanningOpKind(op.op),
      label: '클릭 동작 설정',
      targetLabel: labelOf(doc, op.nodeId),
      before: doc
        ? clickText(doc, prev.clickAction, prev.clickTarget)
        : undefined,
      after: clickText(doc, op.action, op.target),
    };
  },
  set_start_screen: (op, doc) => {
    const prevStart = doc ? currentStartFrameId(doc) : null;
    return {
      opKind: classifyPlanningOpKind(op.op),
      label: '시작 화면 설정',
      before: doc ? (prevStart ? labelOf(doc, prevStart) : '없음') : undefined,
      after: op.frameId ? labelOf(doc, op.frameId) : '해제',
    };
  },
  delete_nodes: (op, doc) => summarizeDeleteNodes(op, doc),
};
