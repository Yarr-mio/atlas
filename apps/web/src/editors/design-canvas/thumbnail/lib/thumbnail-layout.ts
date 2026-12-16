import type { ScreenDescriptionView, ScreenNodeView } from '@polaris/doc-model';
import { pinPlaces } from '@/editors/design-canvas/descriptions/lib/pin-place';

/** 부모 id → 자식(레이어 순서 = 그리는 순서) */
export function childrenByParent(
  nodes: readonly ScreenNodeView[],
): ReadonlyMap<string, readonly ScreenNodeView[]> {
  const children = new Map<string, ScreenNodeView[]>();
  for (const node of nodes) {
    if (node.parent !== null) {
      children.set(node.parent, [...(children.get(node.parent) ?? []), node]);
    }
  }
  return children;
}

export interface ThumbnailBounds {
  readonly maxWidth: number;
  readonly maxHeight: number;
}

/** 프레임을 상자 안에 맞추는 배율. 키우지는 않는다 */
export function thumbnailScale(
  frame: Pick<ScreenNodeView, 'width' | 'height'>,
  { maxWidth, maxHeight }: ThumbnailBounds,
): number {
  if (frame.width <= 0 || frame.height <= 0) {
    return 1;
  }
  return Math.min(maxWidth / frame.width, maxHeight / frame.height, 1);
}

/** 작은 그림 위 번호 핀 하나: 요소 왼쪽 위 모서리(프레임 왼쪽 위 기준, 배율 적용 전)와 그 요소 안 차례 */
export interface ThumbnailPin {
  readonly description: ScreenDescriptionView;
  readonly number: number;
  readonly x: number;
  readonly y: number;
  readonly slot: number;
}

/** 이 프레임 안 요소 디스크립션의 핀 자리(캔버스 핀과 같은 규칙) */
export function thumbnailPins(
  nodes: readonly ScreenNodeView[],
  descriptions: readonly ScreenDescriptionView[],
  frame: ScreenNodeView,
): ThumbnailPin[] {
  return pinPlaces(
    nodes,
    descriptions.filter((description) => description.frame === frame.id),
  ).map((place) => ({
    ...place,
    x: place.x - frame.x,
    y: place.y - frame.y,
  }));
}
