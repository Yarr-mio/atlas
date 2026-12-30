import {
  addArchitectureArrow,
  addArchitectureNode,
  selectArchitecture,
  selectCanvasNodes,
  selectMarkdown,
  updateArchitectureArrow,
  updateArchitectureNode,
} from '@polaris/doc-model';
import { type ArchitectureEditOp, secretRanges } from '@polaris/schema';
import type * as Y from 'yjs';
import {
  type GridPoint,
  type GridSize,
  gridSpots,
} from '@/modules/dev-doc/fixed-doc-grid.ts';
import {
  changeItem,
  createItem,
  type FixedOpRun,
  type FixedOpsResult,
  pickItem,
  rejectEdit,
  removeItem,
  runFixedOps,
  sentCells,
} from '@/modules/dev-doc/fixed-doc-op-run.ts';
import {
  rejectNewSecrets,
  type SecretText,
} from '@/modules/dev-doc/fixed-doc-secret-guard.ts';
import { applyTextOp } from '@/modules/dev-doc/fixed-doc-text-op.ts';

const ArchitectureOp = {
  AddNode: 'add_node',
  UpdateNode: 'update_node',
  DeleteNode: 'delete_node',
  AddArrow: 'add_arrow',
  UpdateArrow: 'update_arrow',
  DeleteArrow: 'delete_arrow',
} as const;

type OpOf<K extends ArchitectureEditOp['op']> = Extract<
  ArchitectureEditOp,
  { op: K }
>;

const NODE = '노드';
const ARROW_MISSING = '두 노드를 잇는 화살표를 찾을 수 없습니다.';
const ARROW_AMBIGUOUS =
  '두 노드를 잇는 화살표가 여러 개입니다. 지금 라벨을 label로 보내 고르세요.';
const ARROW_EXISTS = '같은 라벨의 화살표가 이미 있습니다.';

/** 노드 카드 크기 어림값(px). 웹 편집기와 맞춘다 */
const NODE_SIZE: GridSize = { width: 150, height: 44 };

function newNodeSpots(
  doc: Y.Doc,
  ops: readonly ArchitectureEditOp[],
): GridPoint[] {
  const alive = new Set(selectArchitecture(doc).nodes.map(({ id }) => id));
  const occupied = selectCanvasNodes(doc)
    .filter(({ id }) => alive.has(id))
    .map(({ x, y }) => ({ x, y, ...NODE_SIZE }));
  const added = ops.filter(({ op }) => op === ArchitectureOp.AddNode);
  return gridSpots(
    added.map(() => NODE_SIZE),
    occupied,
  );
}

const nodeIdOf = (doc: Y.Doc, ref: string): string =>
  pickItem(selectArchitecture(doc).nodes, NODE, ref).id;

const endsOf = (doc: Y.Doc, op: { from: string; to: string }) => ({
  from: nodeIdOf(doc, op.from),
  to: nodeIdOf(doc, op.to),
});

function arrowsOf(
  doc: Y.Doc,
  op: { from: string; to: string; label?: string },
): string[] {
  const { from, to } = endsOf(doc, op);
  return selectArchitecture(doc)
    .arrows.filter(
      (arrow) =>
        arrow.from === from &&
        arrow.to === to &&
        (op.label === undefined || arrow.label === op.label),
    )
    .map(({ id }) => id);
}

function arrowIdOf(
  doc: Y.Doc,
  op: OpOf<'update_arrow' | 'delete_arrow'>,
): string {
  const [id, ...others] = arrowsOf(doc, op);
  if (id === undefined) {
    throw rejectEdit(ARROW_MISSING);
  }
  if (others.length > 0) {
    throw rejectEdit(ARROW_AMBIGUOUS);
  }
  return id;
}

function addArrow(run: FixedOpRun, op: OpOf<'add_arrow'>): string {
  const label = op.label ?? '';
  if (arrowsOf(run.doc, { ...op, label }).length > 0) {
    throw rejectEdit(ARROW_EXISTS);
  }
  const cells = { ...endsOf(run.doc, op), label };
  return createItem(run, addArchitectureArrow(run.doc, cells));
}

function applyNodeOp(
  run: FixedOpRun,
  op: OpOf<'update_node' | 'delete_node'>,
): string {
  const id = nodeIdOf(run.doc, op.node);
  if (op.op === ArchitectureOp.DeleteNode) {
    return removeItem(run, id);
  }
  const { op: _op, node: _node, ...cells } = op;
  return changeItem(run, id, () =>
    updateArchitectureNode(run.doc, id, sentCells(cells)),
  );
}

function applyOp(
  run: FixedOpRun,
  op: ArchitectureEditOp,
  spots: GridPoint[],
): string | null {
  const { doc } = run;
  switch (op.op) {
    case ArchitectureOp.AddNode: {
      const { op: _op, ...cells } = op;
      const spot = spots.shift() ?? { x: 0, y: 0 };
      return createItem(run, addArchitectureNode(doc, cells, spot));
    }
    case ArchitectureOp.UpdateNode:
    case ArchitectureOp.DeleteNode:
      return applyNodeOp(run, op);
    case ArchitectureOp.AddArrow:
      return addArrow(run, op);
    case ArchitectureOp.UpdateArrow: {
      const id = arrowIdOf(doc, op);
      return changeItem(run, id, () =>
        updateArchitectureArrow(doc, id, { label: op.newLabel }),
      );
    }
    case ArchitectureOp.DeleteArrow:
      return removeItem(run, arrowIdOf(doc, op));
    default:
      return applyTextOp(run, op);
  }
}

function textsOf(doc: Y.Doc): SecretText[] {
  const { nodes, arrows } = selectArchitecture(doc);
  return [
    ...nodes.flatMap(({ name, description }) => [name, description]),
    ...arrows.map(({ label }) => label),
    selectMarkdown(doc),
  ].map((text) => ({ text, ranges: secretRanges(text) }));
}

/** 아키텍처 개요의 노드 · 화살표 · 설명 글 연산을 적용하고 역연산을 돌려준다 */
export function applyArchitectureOps(
  doc: Y.Doc,
  ops: readonly ArchitectureEditOp[],
): FixedOpsResult {
  const spots = newNodeSpots(doc, ops);
  return rejectNewSecrets(doc, textsOf, () =>
    runFixedOps(doc, ops, (run, op) => applyOp(run, op, spots)),
  );
}
