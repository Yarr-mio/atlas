import { type ReactFlowInstance, useReactFlow } from '@xyflow/react';
import { type RefObject, useCallback } from 'react';
import type { CanvasBox } from '@/editors/canvas/hooks/use-canvas-view';
import {
  LOD_FALLBACK_SIZE,
  VIEW_MARGIN,
} from '@/editors/canvas/lib/canvas-config';
import { boundsOf, canvasNodeBoxes } from '@/editors/canvas/lib/node-box';
import {
  blankPage,
  captureElement,
  type ExportPage,
  useProvideCanvasCapture,
} from '@/shared/export';

/** 문서 그림 배율: 단순 상자(LOD) 배율보다 커서 노드 내용이 다 그려진다 */
const CAPTURE_ZOOM = 1;
/** 새로 그린 노드를 재고 선을 다시 그릴 때까지 기다리는 프레임 수 · 크기가 멈출 때까지 다시 재는 횟수 */
const SETTLE_FRAMES = 3;
const SETTLE_TRIES = 8;
/** 그림에 넣지 않는 떠 있는 것: 도구 모음 · 확대 조절 · 바탕 점 · 범위 선택 */
/** 화면 밖으로 옮길 때 문서 폭보다 이만큼 더 왼쪽에 둔다(px) */
const OFFSCREEN_GAP = 100;
const SKIPPED_CLASSES = [
  'react-flow__panel',
  'react-flow__background',
  'react-flow__nodesselection',
  'react-flow__selection',
] as const;

/**
 * 그림 안에서는 화면 밖으로 옮긴 자리를 없앤다. 복제본은 계산된 스타일(논리 속성 inset-inline-start 포함)을
 * 그대로 받아 left만 덮어쓰면 남으므로, 자리 값이 아예 쓰이지 않는 static으로 둔다
 */
const IN_PLACE: Partial<CSSStyleDeclaration> = { position: 'static' };

const px = (value: number) => `${value}px`;

const keep = (element: HTMLElement) =>
  !SKIPPED_CLASSES.some((name) => element.classList?.contains(name));

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

async function frames(count: number): Promise<void> {
  for (let index = 0; index < count; index += 1) {
    await nextFrame();
  }
}

const sameBox = (a: CanvasBox, b: CanvasBox) =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

const documentBox = (flow: ReactFlowInstance) =>
  boundsOf(canvasNodeBoxes(flow.getNodes(), LOD_FALLBACK_SIZE), VIEW_MARGIN.x);

/** 캔버스를 화면 밖에서 문서 크기(배율 1)로 펼친다. 그 크기에서는 화면 안 노드만 그리기 · 단순 상자가 모두 풀린다 */
async function spread(
  element: HTMLElement,
  flow: ReactFlowInstance,
  box: CanvasBox,
): Promise<void> {
  await flow.setViewport({ x: -box.x, y: -box.y, zoom: CAPTURE_ZOOM });
  element.style.position = 'fixed';
  element.style.top = '0';
  element.style.left = px(-box.width - OFFSCREEN_GAP);
  element.style.width = px(box.width);
  element.style.height = px(box.height);
  await frames(SETTLE_FRAMES);
}

/** 새로 그린 노드의 실제 크기로 문서 영역이 멈출 때까지 다시 펼친다 */
async function spreadWholeDocument(
  element: HTMLElement,
  flow: ReactFlowInstance,
  first: CanvasBox,
): Promise<CanvasBox> {
  let box = first;
  for (let attempt = 0; attempt < SETTLE_TRIES; attempt += 1) {
    await spread(element, flow, box);
    const next = documentBox(flow) ?? box;
    if (sameBox(next, box)) {
      return box;
    }
    box = next;
  }
  return box;
}

/** 문서 전체를 펼쳐 그림으로 담고 원래 자리 · 시점으로 돌려놓는다. 노드가 없으면 빈 쪽 */
async function captureDocument(
  root: RefObject<HTMLDivElement | null>,
  flow: ReactFlowInstance,
): Promise<ExportPage> {
  const element = root.current;
  const first = documentBox(flow);
  if (!element || !first) {
    return blankPage();
  }
  const saved = flow.getViewport();
  const style = element.style.cssText;
  try {
    const box = await spreadWholeDocument(element, flow, first);
    return await captureElement(element, {
      width: box.width,
      height: box.height,
      filter: keep,
      style: IN_PLACE,
    });
  } finally {
    element.style.cssText = style;
    await flow.setViewport(saved);
  }
}

/**
 * 문서 전체를 화면과 같은 모양의 그림으로 담는 함수를 문서 화면(PDF 내보내기, PRD-14)에 건다.
 * 담는 동안 캔버스를 화면 밖에서 문서 크기로 펼쳤다가 원래 자리 · 시점으로 돌려놓는다
 */
export function useCanvasCapture(root: RefObject<HTMLDivElement | null>): void {
  const flow = useReactFlow();
  const capture = useCallback(() => captureDocument(root, flow), [root, flow]);
  useProvideCanvasCapture(capture);
}
