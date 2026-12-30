import { HttpStatus } from '@nestjs/common';
import {
  addArchitectureArrow,
  addArchitectureNode,
  type ArchitectureArrowView,
  selectArchitecture,
  selectCanvasNodes,
  selectMarkdown,
  updateArchitectureArrow,
  updateArchitectureNode,
} from '@polaris/doc-model';
import type { ArchitectureEditOp } from '@polaris/schema';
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
  secretTextOf,
  writtenTexts,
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
/** 겹친 화살표를 한 연산으로 함께 바꾸는 개수. 화살표마다 역연산이 남는다 */
const SAME_ARROWS_MAX = 10;
const ARROWS_TOO_MANY =
  '두 노드 사이에 똑같은 화살표가 너무 많이 겹쳐 있습니다. 웹에서 겹친 것을 지운 뒤 고치세요.';
const ARROW_EXISTS =
  '두 노드를 잇는 화살표가 이미 있습니다(반대 방향도 셉니다). update_arrow로 라벨을 고치거나, delete_arrow로 지우고 다시 만드세요.';
const ARROW_LABEL_TAKEN =
  '두 노드 사이에 같은 라벨의 화살표가 이미 있습니다. 다른 라벨을 쓰세요.';
const ARROW_TO_SELF = '화살표는 서로 다른 노드를 이어야 합니다.';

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
): ArchitectureArrowView[] {
  const { from, to } = endsOf(doc, op);
  return selectArchitecture(doc).arrows.filter(
    (arrow) =>
      arrow.from === from &&
      arrow.to === to &&
      (op.label === undefined || arrow.label === op.label),
  );
}

/** 고른 화살표를 바꾼다. 방향과 라벨이 모두 같게 겹쳐 있으면 가릴 수 없으므로 함께 바꾼다 */
function eachArrow(
  run: FixedOpRun,
  op: OpOf<'update_arrow' | 'delete_arrow'>,
  change: (arrow: ArchitectureArrowView) => void,
): string {
  const arrows = arrowsOf(run.doc, op);
  const [first] = arrows;
  if (!first) {
    throw rejectEdit(ARROW_MISSING);
  }
  if (arrows.some(({ label }) => label !== first.label)) {
    throw rejectEdit(ARROW_AMBIGUOUS);
  }
  if (arrows.length > SAME_ARROWS_MAX) {
    throw rejectEdit(ARROWS_TOO_MANY);
  }
  arrows.forEach(change);
  return first.id;
}

function addArrow(run: FixedOpRun, op: OpOf<'add_arrow'>): string {
  const ends = endsOf(run.doc, op);
  if (ends.from === ends.to) {
    throw rejectEdit(ARROW_TO_SELF);
  }
  const joined = selectArchitecture(run.doc).arrows.some(
    ({ from, to }) =>
      (from === ends.from && to === ends.to) ||
      (from === ends.to && to === ends.from),
  );
  if (joined) {
    throw rejectEdit(ARROW_EXISTS, HttpStatus.CONFLICT);
  }
  const cells = { ...ends, label: op.label ?? '' };
  return createItem(run, addArchitectureArrow(run.doc, cells));
}

function updateArrow(run: FixedOpRun, op: OpOf<'update_arrow'>): string {
  const label = op.newLabel;
  const taken = arrowsOf(run.doc, { ...op, label }).length > 0;
  return eachArrow(run, op, ({ id, label: current }) => {
    if (taken && current !== label) {
      throw rejectEdit(ARROW_LABEL_TAKEN, HttpStatus.CONFLICT);
    }
    changeItem(run, id, () => updateArchitectureArrow(run.doc, id, { label }));
  });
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
      const { op: _op, ...sent } = op;
      const cells = { name: op.name, ...sentCells(sent) };
      const spot = spots.shift() ?? { x: 0, y: 0 };
      return createItem(run, addArchitectureNode(doc, cells, spot));
    }
    case ArchitectureOp.UpdateNode:
    case ArchitectureOp.DeleteNode:
      return applyNodeOp(run, op);
    case ArchitectureOp.AddArrow:
      return addArrow(run, op);
    case ArchitectureOp.UpdateArrow:
      return updateArrow(run, op);
    case ArchitectureOp.DeleteArrow:
      return eachArrow(run, op, ({ id }) => {
        removeItem(run, id);
      });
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
  ].map(secretTextOf);
}

/** 아키텍처 개요의 노드 · 화살표 · 설명 글 연산을 적용하고 역연산을 돌려준다 */
export function applyArchitectureOps(
  doc: Y.Doc,
  ops: readonly ArchitectureEditOp[],
): FixedOpsResult {
  const spots = newNodeSpots(doc, ops);
  return rejectNewSecrets(doc, textsOf, (assertWritten) =>
    runFixedOps(doc, ops, (run, op) => {
      assertWritten(writtenTexts(op));
      return applyOp(run, op, spots);
    }),
  );
}
