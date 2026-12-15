import type { ScreenPoint } from '@polaris/doc-model';
import { moveEndpoint } from '@/editors/design-canvas/selection/lib/endpoint';
import { boxBetween } from '@/editors/design-canvas/selection/lib/geometry';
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
  const to = resizeBox(
    gesture.from,
    gesture.handle,
    delta(gesture.start.canvas, now.canvas),
    { keepRatio: now.shift, fromCenter: now.alt },
  );
  return {
    ...gesture,
    preview: resizePreview(gesture.resizing, ctx.boxes, gesture.from, to),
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
      return {
        ...gesture,
        at: now,
        preview: movePreview(
          gesture.moving,
          lockAxis(delta(start.canvas, now.canvas), now.shift),
        ),
      };
    case GestureKind.Marquee: {
      const range = boxBetween(start.canvas, now.canvas);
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
