import {
  type DocumentProposalChangeSummary,
  ProposalOpKind,
  type ScreenCanvasEditOp,
  ScreenClickAction,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { snapshotYdocItemFields } from '@/modules/document/ydoc-item-snapshot.ts';
import { currentStartFrameId } from '@/modules/planning-proposal/planning-ops-screen-closure.ts';
import {
  clipSummary,
  itemLabelOf,
} from '@/modules/planning-proposal/planning-summary-text.ts';

type ChangeText = Omit<DocumentProposalChangeSummary, 'opKind' | 'detail'>;

type CanvasSummaryBuilder = {
  [K in ScreenCanvasEditOp['op']]: (
    op: Extract<ScreenCanvasEditOp, { op: K }>,
    doc: Y.Doc,
    kind: ProposalOpKind,
  ) => ChangeText;
};

const EDIT_LABELS: Readonly<Record<ProposalOpKind, string>> = {
  create: '캔버스 노드 내용 작성',
  edit: '캔버스 노드 수정',
  delete: '캔버스 노드 내용 삭제',
};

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

function parentLabel(doc: Y.Doc, parent: unknown): string {
  return typeof parent === 'string' ? itemLabelOf(doc, parent) : 'root';
}

function summarizeUpdateDiff(
  op: Extract<ScreenCanvasEditOp, { op: 'update_node' }>,
  doc: Y.Doc,
): { before?: string; after?: string } {
  const prev = snapshotYdocItemFields(doc, op.nodeId);
  const entries = [
    ...Object.entries(op.rect ?? {}),
    ...Object.entries(op.patch ?? {}),
  ].filter(([, value]) => value !== undefined);
  if (entries.length === 0) {
    return {};
  }
  return {
    before: clipSummary(
      entries.map(([key]) => `${key}: ${formatVal(prev[key])}`).join(', '),
    ),
    after: clipSummary(
      entries.map(([key, value]) => `${key}: ${formatVal(value)}`).join(', '),
    ),
  };
}

function clickText(doc: Y.Doc, action: unknown, target: unknown): string {
  if (
    action === ScreenClickAction.enum.navigate &&
    typeof target === 'string'
  ) {
    return `navigate → ${itemLabelOf(doc, target)}`;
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
  doc: Y.Doc,
  total: number = op.nodeIds.length,
): ChangeText {
  return {
    label: deleteLabel(op.nodeIds.length, total),
    targetLabel: op.nodeIds.map((id) => itemLabelOf(doc, id)).join(', '),
  };
}

export const SCREEN_CANVAS_SUMMARIES: CanvasSummaryBuilder = {
  add_node: (op) => {
    const startTag = op.start === true ? ' · 시작 화면' : '';
    const title = clipSummary(op.name ?? op.text ?? op.screenId);
    const parts = [title, rectText(op.rect)].filter(Boolean);
    return {
      label: `캔버스 노드 추가 (${op.type})${startTag}`,
      after: clipSummary(parts.join(' · ')),
    };
  },
  update_node: (op, doc, kind) => {
    const diff = summarizeUpdateDiff(op, doc);
    return {
      label: EDIT_LABELS[kind],
      targetLabel: itemLabelOf(doc, op.nodeId),
      ...diff,
    };
  },
  move_node: (op, doc) => {
    const prevParent = snapshotYdocItemFields(doc, op.nodeId).parent;
    const indexTag = op.index !== undefined ? ` (index ${op.index})` : '';
    return {
      label: '캔버스 노드 이동',
      targetLabel: itemLabelOf(doc, op.nodeId),
      before: parentLabel(doc, prevParent),
      after: `${parentLabel(doc, op.parent)}${indexTag}`,
    };
  },
  set_click_action: (op, doc, kind) => {
    const prev = snapshotYdocItemFields(doc, op.nodeId);
    return {
      label:
        kind === ProposalOpKind.enum.delete
          ? '클릭 동작 해제'
          : '클릭 동작 설정',
      targetLabel: itemLabelOf(doc, op.nodeId),
      before: clickText(doc, prev.clickAction, prev.clickTarget),
      after: clickText(doc, op.action, op.target),
    };
  },
  set_start_screen: ({ frameId }, doc) => {
    const prevStart = currentStartFrameId(doc);
    return {
      label: frameId === null ? '시작 화면 해제' : '시작 화면 설정',
      before: prevStart === null ? undefined : itemLabelOf(doc, prevStart),
      after: frameId === null ? undefined : itemLabelOf(doc, frameId),
    };
  },
  delete_nodes: (op, doc) => summarizeDeleteNodes(op, doc),
};
