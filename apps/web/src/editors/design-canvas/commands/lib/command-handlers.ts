import {
  copyScreenNodes,
  deleteScreenNodes,
  duplicateScreenNodes,
  groupScreenNodes,
  hasDescriptionsWithin,
  pasteScreenClip,
  screenDescriptionsOf,
  type ScreenNodeView,
  type ScreenWrapType,
  type ScreenPoint,
  setScreenNodeParent,
  setScreenNodeRect,
  setScreenSiblingOrder,
  topScreenNodes,
  ungroupScreenNodes,
} from '@polaris/doc-model';
import { type ScreenClip, ScreenNodeType } from '@polaris/schema';
import type * as Y from 'yjs';
import {
  AlignEdge,
  alignPreview,
  Axis,
  distributePreview,
  rowPreview,
} from '@/editors/design-canvas/commands/lib/arrange';
import {
  type PrepareClip,
  sourcedClip,
} from '@/editors/design-canvas/commands/lib/clip-assets';
import {
  clipMemory,
  clipText,
  parseClip,
} from '@/editors/design-canvas/commands/lib/clip-text';
import { DesignCommand } from '@/editors/design-canvas/commands/lib/design-commands';
import {
  PASTE_OFFSET,
  pastePlace,
} from '@/editors/design-canvas/commands/lib/paste-place';
import {
  StackMove,
  stackOrders,
} from '@/editors/design-canvas/commands/lib/stacking';
import {
  absoluteBoxes,
  type Box,
  type Preview,
  type Reparent,
  rounded,
  topSelected,
  unionBox,
} from '@/editors/design-canvas/selection';
import type { AssetTarget } from '@/shared/asset-upload';
import { asUndoStep, type UndoOrigin } from '@/shared/undo';

/** 보기 배율 바꾸기(CV-28). 공통 캔버스 안에서 건다 */
export interface CanvasZoom {
  fitAll(): void;
  fitBox(box: Box): void;
  actual(): void;
  zoomIn(): void;
  zoomOut(): void;
}

/** 명령이 쓰는 편집기 상태 */
export interface CommandEnv {
  readonly doc: Y.Doc;
  readonly undoOrigin: UndoOrigin;
  readonly nodes: readonly ScreenNodeView[];
  readonly selectedIds: ReadonlySet<string>;
  readonly setSelected: (ids: ReadonlySet<string>) => void;
  readonly startRename: (id: string) => void;
  readonly openShortcuts: () => void;
  readonly zoom: CanvasZoom | null;
  /** 이 화면 설계의 프로젝트. 복사할 때 클립에 적는다 */
  readonly assets: AssetTarget | undefined;
  /** 다른 프로젝트 클립의 이미지를 붙이기 전에 복사한다 */
  readonly prepareClip: PrepareClip;
}

/** 붙여넣기 글자(없으면 이 탭에서 마지막 복사)와 여기에 붙여넣기 자리 */
export interface CommandInput {
  readonly text?: string | null;
  readonly here?: ScreenPoint;
}

type Handler = (env: CommandEnv, input: CommandInput) => boolean;

const NONE: ReadonlySet<string> = new Set();

/** 쓰기 하나 = ⌘Z 한 번 */
function step<T>(env: CommandEnv, write: () => T): T {
  return asUndoStep(env.undoOrigin, () =>
    env.doc.transact(write, env.undoOrigin),
  );
}

function select(env: CommandEnv, ids: readonly string[]): boolean {
  env.setSelected(new Set(ids));
  return true;
}

function writePreview(env: CommandEnv, preview: Preview): boolean {
  if (preview.size === 0) {
    return false;
  }
  step(env, () => {
    for (const [id, patch] of preview) {
      setScreenNodeRect(env.doc, id, rounded(patch), env.undoOrigin);
    }
  });
  return true;
}

function copy(env: CommandEnv): boolean {
  const clip = copyScreenNodes(env.nodes, env.selectedIds);
  if (clip) {
    clipMemory.write(clipText(sourcedClip(clip, env.assets)));
  }
  return clip !== null;
}

/** 고른 것(하위 포함)에 디스크립션 · 핀이 붙어 있으면 잘라낼 수 없다(CV-21, 클립에 담기지 않아 잃는다) */
function holdsPins(env: CommandEnv): boolean {
  return hasDescriptionsWithin(
    screenDescriptionsOf(env.doc, env.nodes),
    env.nodes,
    env.selectedIds,
  );
}

function remove(env: CommandEnv): boolean {
  if (env.selectedIds.size === 0) {
    return false;
  }
  step(env, () =>
    deleteScreenNodes(env.doc, [...env.selectedIds], env.undoOrigin),
  );
  env.setSelected(NONE);
  return true;
}

function paste(env: CommandEnv, { text, here }: CommandInput): boolean {
  const clip = parseClip(text ?? clipMemory.read() ?? '');
  if (!clip) {
    return false;
  }
  const place = pastePlace(env.nodes, clip, here);
  const write = (ready: ScreenClip) =>
    select(
      env,
      step(env, () => pasteScreenClip(env.doc, ready, place, env.undoOrigin)),
    );
  const pending = env.prepareClip(clip);
  if (!pending) {
    return write(clip);
  }
  void pending.then((ready) => ready && write(ready));
  return true;
}

function wrap(env: CommandEnv, type: ScreenWrapType): boolean {
  const ids = [...env.selectedIds];
  const wrapper =
    ids.length > 0 &&
    step(env, () => groupScreenNodes(env.doc, ids, type, env.undoOrigin));
  return wrapper ? select(env, [wrapper]) : false;
}

function stack(env: CommandEnv, move: StackMove): boolean {
  const orders = stackOrders(env.nodes, env.selectedIds, move);
  if (orders.length > 0) {
    step(env, () =>
      orders.forEach(({ parent, order }) =>
        setScreenSiblingOrder(env.doc, parent, order, env.undoOrigin),
      ),
    );
  }
  return env.selectedIds.size > 0;
}

const align =
  (edge: AlignEdge): Handler =>
  (env) =>
    writePreview(env, alignPreview(env.nodes, env.selectedIds, edge));

const zoom =
  (act: (zoom: CanvasZoom, env: CommandEnv) => void): Handler =>
  (env) => {
    if (env.zoom) {
      act(env.zoom, env);
    }
    return env.zoom !== null;
  };

const onlyId = (env: CommandEnv) =>
  env.selectedIds.size === 1 ? [...env.selectedIds][0] : undefined;

/** 명령 → 쓰기. 할 일이 없으면 false(키를 브라우저에 돌려준다) */
const HANDLERS: Readonly<Record<DesignCommand, Handler>> = {
  copy,
  cut: (env) => !holdsPins(env) && copy(env) && remove(env),
  paste,
  'paste-here': paste,
  duplicate: (env) =>
    env.selectedIds.size > 0 &&
    select(
      env,
      step(env, () =>
        duplicateScreenNodes(
          env.doc,
          env.selectedIds,
          PASTE_OFFSET,
          env.undoOrigin,
        ),
      ),
    ),
  delete: remove,
  'select-all': (env) =>
    select(
      env,
      env.nodes.filter((node) => node.parent === null).map((node) => node.id),
    ),
  group: (env) => wrap(env, ScreenNodeType.enum.group),
  frame: (env) => wrap(env, ScreenNodeType.enum.frame),
  ungroup: (env) =>
    env.selectedIds.size > 0 &&
    select(
      env,
      step(env, () =>
        ungroupScreenNodes(env.doc, env.selectedIds, env.undoOrigin),
      ),
    ),
  row: (env) => writePreview(env, rowPreview(env.nodes, env.selectedIds)),
  forward: (env) => stack(env, StackMove.Forward),
  backward: (env) => stack(env, StackMove.Backward),
  front: (env) => stack(env, StackMove.Front),
  back: (env) => stack(env, StackMove.Back),
  'align-left': align(AlignEdge.Left),
  'align-right': align(AlignEdge.Right),
  'align-top': align(AlignEdge.Top),
  'align-bottom': align(AlignEdge.Bottom),
  'align-center-x': align(AlignEdge.CenterX),
  'align-center-y': align(AlignEdge.CenterY),
  'distribute-x': (env) =>
    writePreview(env, distributePreview(env.nodes, env.selectedIds, Axis.X)),
  'distribute-y': (env) =>
    writePreview(env, distributePreview(env.nodes, env.selectedIds, Axis.Y)),
  rename: (env) => {
    const id = onlyId(env);
    if (id !== undefined) {
      env.startRename(id);
    }
    return id !== undefined;
  },
  shortcuts: (env) => {
    env.openShortcuts();
    return true;
  },
  'zoom-fit': zoom((view) => view.fitAll()),
  'zoom-selection': zoom((view, env) => {
    const boxes = absoluteBoxes(env.nodes);
    const box = unionBox(
      topSelected(env.nodes, env.selectedIds).flatMap(
        (node) => boxes.get(node.id) ?? [],
      ),
    );
    if (box) {
      view.fitBox(box);
    }
  }),
  'zoom-actual': zoom((view) => view.actual()),
  'zoom-in': zoom((view) => view.zoomIn()),
  'zoom-out': zoom((view) => view.zoomOut()),
};

/** 명령을 실행한다. 할 일이 없었으면 false */
export function runCommand(
  command: DesignCommand,
  env: CommandEnv,
  input: CommandInput = {},
): boolean {
  return HANDLERS[command](env, input);
}

/**
 * Option/Alt를 누른 채 옮기고 놓기(CV-12): 원본은 두고, 옮긴 거리만큼 비켜 복제한 뒤 놓은 곳의 부모로 옮긴다.
 * 복제 · 부모 바꾸기가 ⌘Z 한 번. 복제본을 고른다
 */
export function duplicateMove(
  env: CommandEnv,
  preview: Preview,
  reparents: readonly Reparent[],
): void {
  const originals = topScreenNodes(env.nodes, preview.keys());
  const [first] = originals;
  const patch = first && preview.get(first.id);
  if (!first || !patch) {
    return;
  }
  const { x = 0, y = 0 } = rounded({
    x: (patch.x ?? first.x) - first.x,
    y: (patch.y ?? first.y) - first.y,
  });
  const offset = { x, y };
  const copies = step(env, () => {
    const made = duplicateScreenNodes(
      env.doc,
      originals.map((node) => node.id),
      offset,
      env.undoOrigin,
    );
    originals.forEach((node, at) => {
      const moved = reparents.find((each) => each.id === node.id);
      const copy = made[at];
      if (moved && copy) {
        setScreenNodeParent(env.doc, copy, moved.parent, env.undoOrigin);
      }
    });
    return made;
  });
  select(env, copies);
}
