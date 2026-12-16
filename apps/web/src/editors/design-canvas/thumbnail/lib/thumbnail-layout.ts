import type { ScreenDescriptionView, ScreenNodeView } from '@polaris/doc-model';
import { pinPlaces } from '@/editors/design-canvas/descriptions/lib/pin-place';

/** 작은 그림이 들어갈 상자(px) */
export interface ThumbnailBounds {
  readonly maxWidth: number;
  readonly maxHeight: number;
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
