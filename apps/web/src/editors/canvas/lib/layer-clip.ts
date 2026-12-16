import type { CanvasNodeInput } from '@/editors/canvas/lib/canvas-options';
import type { CanvasPoint } from '@/editors/canvas/lib/canvas-types';
import { absoluteOrigin } from '@/editors/canvas/lib/node-box';

/** 캔버스 기준 영역(변 좌표) */
export interface ClipRect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

type Rect = ClipRect;

/** 노드 하나의 캔버스 기준 왼쪽 위와, 자르는 조상들의 영역이 겹친 곳(자르는 조상이 없으면 undefined) */
export interface LayerArea {
  readonly origin: CanvasPoint;
  readonly clip: ClipRect | undefined;
}

/** 지금 자리의 레이어 노드: 위치는 부모 기준(끄는 중이면 끄는 자리) */
export type LayerBox = Pick<
  CanvasNodeInput,
  'id' | 'parent' | 'clipsChildren' | 'width' | 'height'
> &
  CanvasPoint;

/** 캔버스 기준 왼쪽 위 → 캔버스 기준 영역 */
function rectAt(box: LayerBox, origin: CanvasPoint): Rect {
  return {
    left: origin.x,
    top: origin.y,
    right: origin.x + (box.width ?? 0),
    bottom: origin.y + (box.height ?? 0),
  };
}

function intersect(a: Rect | undefined, b: Rect): Rect {
  return a
    ? {
        left: Math.max(a.left, b.left),
        top: Math.max(a.top, b.top),
        right: Math.min(a.right, b.right),
        bottom: Math.min(a.bottom, b.bottom),
      }
    : b;
}

/**
 * 노드 상자 기준 inset. 음수는 상자 밖으로 그만큼 더 보인다는 뜻이라, 선택 테두리 · 선 두께처럼
 * 상자 밖에 그려지는 것도 정확히 프레임 가장자리에서 잘린다
 */
function insetOf(box: Rect, clip: Rect): string {
  const top = clip.top - box.top;
  const right = box.right - clip.right;
  const bottom = box.bottom - clip.bottom;
  const left = clip.left - box.left;
  return `inset(${top}px ${right}px ${bottom}px ${left}px)`;
}

/**
 * 노드 id → 캔버스 기준 왼쪽 위 · 받는 자르기 영역. 자르는 조상(clipsChildren)들의 영역이 겹친 곳이다 [화면 · PNG 내보내기].
 * boxes는 부모가 자식보다 앞에 와야 한다
 */
export function layerAreas(
  boxes: readonly LayerBox[],
): ReadonlyMap<string, LayerArea> {
  const origins = new Map<string, CanvasPoint>();
  const clipFor = new Map<string, Rect | undefined>();
  const areas = new Map<string, LayerArea>();
  const ofParent = <T>(map: ReadonlyMap<string, T>, box: LayerBox) =>
    box.parent === undefined ? undefined : map.get(box.parent);
  for (const box of boxes) {
    const origin = absoluteOrigin(box, origins);
    origins.set(box.id, origin);
    const inherited = ofParent(clipFor, box);
    areas.set(box.id, { origin, clip: inherited });
    clipFor.set(
      box.id,
      box.clipsChildren ? intersect(inherited, rectAt(box, origin)) : inherited,
    );
  }
  return areas;
}

/**
 * 노드 id → CSS clip-path. 자식을 자르는 조상(프레임)들의 영역이 겹친 곳 밖을 잘라 낸다.
 * React Flow는 자식 노드를 부모 DOM 안에 두지 않으므로 overflow 대신 노드마다 자른다.
 * boxes는 부모가 자식보다 앞에 와야 한다. 자르는 조상이 없는 노드는 없다
 */
export function layerClips(
  boxes: readonly LayerBox[],
): ReadonlyMap<string, string> {
  const areas = layerAreas(boxes);
  const clips = new Map<string, string>();
  for (const box of boxes) {
    const area = areas.get(box.id);
    if (area?.clip) {
      clips.set(box.id, insetOf(rectAt(box, area.origin), area.clip));
    }
  }
  return clips;
}
