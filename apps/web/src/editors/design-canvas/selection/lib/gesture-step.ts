import type { ScreenPoint } from '@polaris/doc-model';
import { moveEndpoint } from '@/editors/design-canvas/selection/lib/endpoint';
import { unionBox } from '@/editors/design-canvas/selection/lib/geometry';
import { rectBetween } from '@/editors/design-canvas/tools';
import {
  DRAG_DISTANCE,
  type Gesture,
  type GestureContext,
  GestureKind,
  type PointerAt,
} from '@/editors/design-canvas/selection/lib/gesture-types';
import { marqueeTargets } from '@/editors/design-canvas/selection/lib/marquee';
import {
  lockAxis,
  movePreview,
} from '@/editors/design-canvas/selection/lib/move';
import { NO_PREVIEW } from '@/editors/design-canvas/selection/lib/preview';
import {
  resizeBox,
  resizePreview,
} from '@/editors/design-canvas/selection/lib/resize';
import {
  SNAP_DISTANCE,
  snapMove,
  snapResize,
  snapTargets,
} from '@/editors/design-canvas/selection/lib/snap';

const delta = (a: ScreenPoint, b: ScreenPoint) => ({
  x: b.x - a.x,
  y: b.y - a.y,
});

const moved = (start: PointerAt, now: PointerAt) =>
  Math.hypot(now.client.x - start.client.x, now.client.y - start.client.y) >=
  DRAG_DISTANCE;

type Resizing = Extract<Gesture, { kind: typeof GestureKind.Resize }>;
type Ending = Extract<Gesture, { kind: typeof GestureKind.End }>;

/** 크기 손잡이 끌기: Shift 비율 유지 · Alt 가운데 고정 */
function stepResize(
  gesture: Resizing,
  now: PointerAt,
  ctx: GestureContext,
): Gesture {
  const resized = resizeBox(
    gesture.from,
    gesture.handle,
    delta(gesture.start.canvas, now.canvas),
    { keepRatio: now.shift, fromCenter: now.alt },
  );
  const { box: to, guides } =
    now.ctrl || now.shift || now.alt
      ? { box: resized, guides: [] }
      : snapResize(
          resized,
          gesture.handle,
          snapTargets(ctx.nodes, ctx.boxes, gesture.resizing),
          SNAP_DISTANCE / ctx.zoom,
        );
  return {
    ...gesture,
    guides,
    preview: resizePreview(gesture.resizing, ctx.boxes, gesture.from, to),
  };
}

type Moving = Extract<Gesture, { kind: typeof GestureKind.Move }>;

/** 옮길 때 붙을 대상. Option/Alt 복제 끌기면 제자리에 남는 원본에도 붙는다 */
function moveTargets(gesture: Moving, now: PointerAt, ctx: GestureContext) {
  const targets = snapTargets(ctx.nodes, ctx.boxes, gesture.moving);
  return now.alt
    ? [
        ...targets,
        ...gesture.moving.flatMap((node) => ctx.boxes.get(node.id) ?? []),
      ]
    : targets;
}

/**
 * 옮기기: Shift 축 고정, 같은 부모의 다른 노드 · 부모 프레임 가장자리 · 가운데에 붙고 가이드를 보인다(CV-12).
 * Ctrl을 누르는 동안은 붙지 않는다
 */
function stepMove(
  gesture: Moving,
  now: PointerAt,
  ctx: GestureContext,
): Gesture {
  const locked = lockAxis(delta(gesture.start.canvas, now.canvas), now.shift);
  const box = unionBox(
    gesture.moving.flatMap((node) => ctx.boxes.get(node.id) ?? []),
  );
  const snap =
    box && !now.ctrl
      ? snapMove(
          { ...box, x: box.x + locked.x, y: box.y + locked.y },
          moveTargets(gesture, now, ctx),
          SNAP_DISTANCE / ctx.zoom,
          { x: !now.shift || locked.x !== 0, y: !now.shift || locked.y !== 0 },
        )
      : { offset: { x: 0, y: 0 }, guides: [] };
  return {
    ...gesture,
    at: now,
    guides: snap.guides,
    preview: movePreview(gesture.moving, {
      x: locked.x + snap.offset.x,
      y: locked.y + snap.offset.y,
    }),
  };
}

/** 선 끝점 끌기 */
function stepEnd(
  gesture: Ending,
  now: PointerAt,
  ctx: GestureContext,
): Gesture {
  const patch = moveEndpoint(gesture.line, ctx.boxes, gesture.end, now.canvas);
  return {
    ...gesture,
    preview: patch ? new Map([[gesture.line.id, patch]]) : NO_PREVIEW,
  };
}

/** 움직이기: 끄는 중 미리보기(이 화면만)와 범위 · 강조 */
export function stepGesture(
  gesture: Gesture,
  now: PointerAt,
  ctx: GestureContext,
): Gesture {
  const { start } = gesture;
  switch (gesture.kind) {
    case GestureKind.Press:
      return moved(start, now)
        ? stepGesture(
            {
              kind: GestureKind.Move,
              start,
              at: now,
              moving: gesture.moving,
              preview: NO_PREVIEW,
            },
            now,
            ctx,
          )
        : gesture;
    case GestureKind.Move:
      return stepMove(gesture, now, ctx);
    case GestureKind.Marquee: {
      // 리뷰(2026-12-17): 본문이 같던 selection/lib/geometry의 boxBetween을 지우고 그리기의 rectBetween을 쓴다
      const range = rectBetween(start.canvas, now.canvas);
      return {
        ...gesture,
        range,
        picked: marqueeTargets(ctx.nodes, ctx.boxes, range, gesture.scope),
      };
    }
    case GestureKind.Resize:
      return stepResize(gesture, now, ctx);
    case GestureKind.End:
      return stepEnd(gesture, now, ctx);
  }
}
