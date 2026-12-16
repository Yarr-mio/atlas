import type { ScreenNodeView, ScreenPoint } from '@polaris/doc-model';
import { useReactFlow } from '@xyflow/react';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { absoluteBoxes } from '@/editors/design-canvas/selection/lib/geometry';
import {
  duplicatingOf,
  finishGesture,
  guidesOf,
  previewOf,
  startGesture,
} from '@/editors/design-canvas/selection/lib/gesture';
import { stepInto } from '@/editors/design-canvas/selection/lib/pick';
import type { Guide } from '@/editors/design-canvas/selection/lib/snap';
import { stepGesture } from '@/editors/design-canvas/selection/lib/gesture-step';
import {
  type Gesture,
  type GestureContext,
  GestureKind,
  type PointerAt,
  PressKind,
  type PressTarget,
} from '@/editors/design-canvas/selection/lib/gesture-types';
import { LineEnd } from '@/editors/design-canvas/selection/lib/endpoint';
import type { Box } from '@/editors/design-canvas/selection/lib/geometry';
import type { Preview } from '@/editors/design-canvas/selection/lib/preview';
import type { Reparent } from '@/editors/design-canvas/selection/lib/reparent';
import { RESIZE_HANDLES } from '@/editors/design-canvas/selection/lib/resize';
import { PIN_ATTRIBUTE } from '@/editors/design-canvas/lib/pin-attribute';

/** 고르기 층이 눌린 곳을 알아보는 표시 */
export const HANDLE_ATTRIBUTE = 'data-resize-handle';
export const LINE_END_ATTRIBUTE = 'data-line-end';
export const FRAME_LABEL_ATTRIBUTE = 'data-frame-label';

const PRIMARY_BUTTON = 0;
const NODE_SELECTOR = '.react-flow__node';
const NODE_ID_ATTRIBUTE = 'data-id';
/** 캔버스 위 막대 · 입력칸 · 번호 핀은 고르기 층이 건드리지 않는다 */
const OUTSIDE_SELECTOR = `.react-flow__panel, input, textarea, [contenteditable], [${PIN_ATTRIBUTE}]`;
const ESCAPE = 'Escape';
const FLOW_SELECTOR = '.react-flow';

export interface SelectionGestureInput {
  /** 문서 노드(끄는 중 미리보기를 덮지 않은 것) */
  nodes: readonly ScreenNodeView[];
  selectedIds: ReadonlySet<string>;
  setSelected: (ids: ReadonlySet<string>) => void;
  /** 끄는 중 미리보기. duplicate면 원본은 두고 복사본 미리보기를 옮긴다 */
  setPreview: (preview: Preview, options?: CommitOptions) => void;
  commit: (
    preview: Preview,
    reparents: readonly Reparent[],
    options?: CommitOptions,
  ) => void;
}

/** 미리보기 · 놓을 때 쓰기 방식. duplicate: Option/Alt를 누른 채 옮겼다(CV-12 복제하며 끌기) */
export interface CommitOptions {
  readonly duplicate?: boolean;
}

/** 범위 선택 중 그릴 것 */
export interface Marquee {
  readonly range: Box;
  readonly picked: readonly string[];
}

function targetOf(element: Element): PressTarget {
  const handle = element
    .closest(`[${HANDLE_ATTRIBUTE}]`)
    ?.getAttribute(HANDLE_ATTRIBUTE);
  const resize = RESIZE_HANDLES.find((each) => each === handle);
  if (resize) {
    return { kind: PressKind.Handle, handle: resize };
  }
  const end = element
    .closest(`[${LINE_END_ATTRIBUTE}]`)
    ?.getAttribute(LINE_END_ATTRIBUTE);
  if (end !== undefined && end !== null) {
    return {
      kind: PressKind.End,
      end: Number(end) === LineEnd.Start ? LineEnd.Start : LineEnd.End,
    };
  }
  const id = element.closest(NODE_SELECTOR)?.getAttribute(NODE_ID_ATTRIBUTE);
  return id
    ? {
        kind: PressKind.Node,
        id,
        label: element.closest(`[${FRAME_LABEL_ATTRIBUTE}]`) !== null,
      }
    : { kind: PressKind.Empty };
}

function contextOf(
  nodes: readonly ScreenNodeView[],
  selected: ReadonlySet<string>,
  zoom: number,
): GestureContext {
  return {
    nodes,
    byId: new Map(nodes.map((node) => [node.id, node])),
    boxes: absoluteBoxes(nodes),
    selected,
    zoom,
  };
}

const marqueeOf = (gesture: Gesture | null): Marquee | null =>
  gesture?.kind === GestureKind.Marquee && gesture.range
    ? { range: gesture.range, picked: gesture.picked }
    : null;

/** 끄는 중 고르기 층이 그릴 것: 범위 · 정렬 가이드 */
export interface SelectionOverlay {
  readonly marquee: Marquee | null;
  readonly guides: readonly Guide[];
}

const NO_OVERLAY: SelectionOverlay = { marquee: null, guides: [] };

interface Listeners {
  readonly latest: { current: SelectionGestureInput };
  readonly toCanvas: (client: ScreenPoint) => ScreenPoint;
  readonly zoom: () => number;
  readonly setOverlay: (overlay: SelectionOverlay) => void;
}

function pointerAt(
  event: MouseEvent,
  toCanvas: (client: ScreenPoint) => ScreenPoint,
): PointerAt {
  const client = { x: event.clientX, y: event.clientY };
  return {
    canvas: toCanvas(client),
    client,
    shift: event.shiftKey,
    alt: event.altKey,
    meta: event.metaKey || event.ctrlKey,
    ctrl: event.ctrlKey,
  };
}

interface WindowHandlers {
  readonly move: (event: PointerEvent) => void;
  readonly up: (event: PointerEvent) => void;
  readonly cancel: () => void;
  readonly key: (event: KeyboardEvent) => void;
}

/** 끌기 하나 동안 창에서 움직임 · 놓기 · 포인터 취소 · 키(먼저)를 받는다. abort로 모두 뗀다 */
function listenWindow({ move, up, cancel, key }: WindowHandlers) {
  const listening = new AbortController();
  const { signal } = listening;
  window.addEventListener('pointermove', move, { signal });
  window.addEventListener('pointerup', up, { signal });
  window.addEventListener('pointercancel', cancel, { signal });
  window.addEventListener('keydown', key, { capture: true, signal });
  return listening;
}

/** 누르기 하나가 끝날 때까지 창에서 움직임 · 놓기 · Esc를 받는 끌기 하나 */
function gestureSession({ latest, toCanvas, zoom, setOverlay }: Listeners) {
  let gesture: Gesture | null = null;
  let ctx: GestureContext | null = null;
  let listening: AbortController | null = null;
  const pointerOf = (event: MouseEvent) => pointerAt(event, toCanvas);
  const show = (next: Gesture | null) => {
    latest.current.setPreview(previewOf(next), {
      duplicate: duplicatingOf(next),
    });
    setOverlay(
      next ? { marquee: marqueeOf(next), guides: guidesOf(next) } : NO_OVERLAY,
    );
  };
  const stop = () => {
    listening?.abort();
    listening = null;
    gesture = null;
    show(null);
  };
  const move = (event: PointerEvent) => {
    if (gesture && ctx) {
      gesture = stepGesture(gesture, pointerOf(event), ctx);
      show(gesture);
    }
  };
  const up = (event: PointerEvent) => {
    const result = gesture && ctx ? finishGesture(gesture, ctx) : {};
    if (result.commit) {
      latest.current.commit(result.commit.preview, result.commit.reparents, {
        duplicate: gesture?.kind === GestureKind.Move && event.altKey,
      });
    }
    stop();
    if (result.selection) {
      latest.current.setSelected(result.selection);
    }
  };
  const key = (event: KeyboardEvent) => {
    if (event.key === ESCAPE) {
      event.preventDefault();
      event.stopImmediatePropagation();
      stop();
    }
  };
  const begin = (target: Element, event: PointerEvent) => {
    const { nodes, selectedIds, setSelected } = latest.current;
    ctx = contextOf(nodes, selectedIds, zoom());
    const started = startGesture(targetOf(target), pointerOf(event), ctx);
    if (started.selection) {
      setSelected(started.selection);
    }
    gesture = started.gesture;
    if (gesture) {
      listening = listenWindow({ move, up, cancel: stop, key });
    }
  };
  return { begin, stop };
}

/** 캔버스 바탕의 왼쪽 버튼 누르기를 받는다(막대 · 입력칸은 빼고). 떼기 함수를 돌려준다 */
function listenGestures(root: HTMLElement, listeners: Listeners) {
  const session = gestureSession(listeners);
  const onDown = (event: PointerEvent) => {
    const { target } = event;
    if (
      event.button !== PRIMARY_BUTTON ||
      !(target instanceof Element) ||
      target.closest(OUTSIDE_SELECTOR)
    ) {
      return;
    }
    if (!target.closest(NODE_SELECTOR)) {
      // 빈 곳 · 손잡이 끌기는 글자 고르기 · React Flow 마우스 처리를 막는다. 노드는 더블클릭(텍스트 고치기)이 살게 둔다
      event.preventDefault();
    }
    session.begin(target, event);
  };
  const onDoubleClick = (event: MouseEvent) => {
    const id =
      event.target instanceof Element
        ? event.target.closest(NODE_SELECTOR)?.getAttribute(NODE_ID_ATTRIBUTE)
        : undefined;
    const { nodes, selectedIds, setSelected } = listeners.latest.current;
    const inner = id
      ? stepInto(new Map(nodes.map((node) => [node.id, node])), selectedIds, id)
      : undefined;
    if (inner) {
      // 한 단계 안쪽으로 고르기만 한다(텍스트 고치기는 그 텍스트를 고른 뒤 다시 더블클릭)
      event.stopPropagation();
      setSelected(new Set([inner]));
    }
  };
  root.addEventListener('pointerdown', onDown);
  root.addEventListener('dblclick', onDoubleClick, true);
  return () => {
    root.removeEventListener('pointerdown', onDown);
    root.removeEventListener('dblclick', onDoubleClick, true);
    session.stop();
  };
}

/**
 * 선택 도구의 왼쪽 버튼 포인터(CV-10 · 12 · 13): 캔버스(React Flow 바탕)에서 누르기 · 끌기 · 놓기를 받아
 * 순수 함수(lib/gesture)로 고르기 · 미리보기 · 쓰기를 정한다. 끄는 중에는 이 화면에만 보이고 놓을 때 한 번 쓴다.
 * 더블클릭은 고른 그룹 · 프레임의 한 단계 안쪽을 고른다(CV-11). Esc · 포인터 취소(pointercancel)는 끌기를 취소한다. layer는 React Flow 안에 그린 고르기 층(그 캔버스 바탕을 찾는다)
 */
export function useSelectionGesture(
  layer: RefObject<HTMLElement | null>,
  input: SelectionGestureInput,
): SelectionOverlay {
  const { screenToFlowPosition, getZoom } = useReactFlow();
  const latest = useRef(input);
  const [overlay, setOverlay] = useState<SelectionOverlay>(NO_OVERLAY);
  useEffect(() => {
    latest.current = input;
  });
  useEffect(() => {
    const root = layer.current?.closest<HTMLElement>(FLOW_SELECTOR);
    return root
      ? listenGestures(root, {
          latest,
          toCanvas: screenToFlowPosition,
          zoom: getZoom,
          setOverlay,
        })
      : undefined;
  }, [layer, screenToFlowPosition, getZoom]);
  return overlay;
}
