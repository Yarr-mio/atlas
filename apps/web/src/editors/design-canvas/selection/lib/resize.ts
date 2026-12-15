import type { ScreenNodeView, ScreenPoint } from '@polaris/doc-model';
import { SCREEN_STROKE_TYPES } from '@polaris/schema';
import {
  type Box,
  parentOrigin,
} from '@/editors/design-canvas/selection/lib/geometry';
import type { Preview } from '@/editors/design-canvas/selection/lib/preview';

/** 선택 테두리 손잡이(CV-13): 변 넷 · 모서리 넷 */
export const ResizeHandle = {
  N: 'n',
  S: 's',
  E: 'e',
  W: 'w',
  NE: 'ne',
  NW: 'nw',
  SE: 'se',
  SW: 'sw',
} as const;
export type ResizeHandle = (typeof ResizeHandle)[keyof typeof ResizeHandle];
export const RESIZE_HANDLES = Object.values(ResizeHandle);

/** 크기를 줄여도 이보다 작아지지 않는다(뒤집지 않음, 캔버스 px) */
export const MIN_SIZE = 1;
const HALF = 2;

export interface ResizeOptions {
  /** Shift: 비율 유지 */
  readonly keepRatio: boolean;
  /** Option/Alt: 가운데 고정 */
  readonly fromCenter: boolean;
}

const has = (handle: ResizeHandle, side: string) => handle.includes(side);

/** 손잡이 쪽 변만 delta만큼 옮긴 너비 · 높이 변화(가운데 고정이면 두 배) */
function grow(handle: ResizeHandle, delta: ScreenPoint, fromCenter: boolean) {
  const factor = fromCenter ? HALF : 1;
  const dx = has(handle, 'e') ? delta.x : has(handle, 'w') ? -delta.x : 0;
  const dy = has(handle, 's') ? delta.y : has(handle, 'n') ? -delta.y : 0;
  return { dw: dx * factor, dh: dy * factor };
}

function keepRatio(box: Box, handle: ResizeHandle, size: Size): Size {
  const horizontal = has(handle, 'e') || has(handle, 'w');
  const vertical = has(handle, 'n') || has(handle, 's');
  const ratio = box.width / box.height;
  if (horizontal && !vertical) {
    return { w: size.w, h: size.w / ratio };
  }
  if (vertical && !horizontal) {
    return { w: size.h * ratio, h: size.h };
  }
  const scale = Math.max(size.w / box.width, size.h / box.height);
  return { w: box.width * scale, h: box.height * scale };
}

/** 고정되는 쪽을 기준으로 새 상자 자리 */
interface Size {
  readonly w: number;
  readonly h: number;
}

function anchored(
  box: Box,
  handle: ResizeHandle,
  { w, h }: Size,
  fromCenter: boolean,
): Box {
  if (fromCenter) {
    return {
      x: box.x + (box.width - w) / HALF,
      y: box.y + (box.height - h) / HALF,
      width: w,
      height: h,
    };
  }
  const horizontal = has(handle, 'e') || has(handle, 'w');
  const vertical = has(handle, 'n') || has(handle, 's');
  const x = has(handle, 'w')
    ? box.x + box.width - w
    : horizontal
      ? box.x
      : box.x + (box.width - w) / HALF;
  const y = has(handle, 'n')
    ? box.y + box.height - h
    : vertical
      ? box.y
      : box.y + (box.height - h) / HALF;
  return { x, y, width: w, height: h };
}

/**
 * 손잡이를 delta(캔버스 px)만큼 끈 새 상자(CV-13). 반대쪽 변이 고정되고, Alt면 가운데 고정,
 * Shift면 처음 비율 유지(변 손잡이는 다른 변을 가운데 기준으로 맞춘다). 뒤집지 않고 최소 1px
 */
export function resizeBox(
  box: Box,
  handle: ResizeHandle,
  delta: ScreenPoint,
  { keepRatio: ratio, fromCenter }: ResizeOptions,
): Box {
  const { dw, dh } = grow(handle, delta, fromCenter);
  let size = {
    w: Math.max(MIN_SIZE, box.width + dw),
    h: Math.max(MIN_SIZE, box.height + dh),
  };
  if (ratio && box.width > 0 && box.height > 0) {
    size = keepRatio(box, handle, size);
  }
  return anchored(box, handle, size, fromCenter);
}

// 리뷰(2026-12-17): 이 파일 안에서만 쓰여 export를 뺐다
/** from 상자 안 자리를 to 상자로 같은 비율로 옮긴 상자 */
function scaleInto(inner: Box, from: Box, to: Box): Box {
  const sx = from.width === 0 ? 1 : to.width / from.width;
  const sy = from.height === 0 ? 1 : to.height / from.height;
  return {
    x: to.x + (inner.x - from.x) * sx,
    y: to.y + (inner.y - from.y) * sy,
    width: inner.width * sx,
    height: inner.height * sy,
  };
}

function scalePoints(points: readonly ScreenPoint[], before: Box, after: Box) {
  const sx = before.width === 0 ? 1 : after.width / before.width;
  const sy = before.height === 0 ? 1 : after.height / before.height;
  return points.map((p) => ({ x: p.x * sx, y: p.y * sy }));
}

/**
 * 묶음 크기 바꾸기(CV-13): 고른 노드마다 묶음 상자 안 자리 · 크기를 같은 비율로. 선은 점도 같은 비율로.
 * 자식은 부모 기준 자리를 그대로 둔다
 */
export function resizePreview(
  nodes: readonly ScreenNodeView[],
  boxes: ReadonlyMap<string, Box>,
  from: Box,
  to: Box,
): Preview {
  return new Map(
    nodes.flatMap((node) => {
      const before = boxes.get(node.id);
      if (!before) {
        return [];
      }
      const after = scaleInto(before, from, to);
      const origin = parentOrigin(node, boxes);
      return [
        [
          node.id,
          {
            x: after.x - origin.x,
            y: after.y - origin.y,
            width: after.width,
            height: after.height,
            ...(SCREEN_STROKE_TYPES.has(node.type) && node.points
              ? { points: scalePoints(node.points, before, after) }
              : {}),
          },
        ],
      ];
    }),
  );
}
