import type { ScreenDescriptionView, ScreenNodeView } from '@polaris/doc-model';
import { absoluteBoxes } from '@/editors/design-canvas/selection';

/** 핀과 요소 모서리 사이 틈(화면 px). 핀이 선택 손잡이 · 요소 내용을 가리지 않는다 */
export const PIN_GAP = 4;
/** 한 요소의 핀 사이 거리(화면 px, 핀 지름 20 + 틈 4) */
export const PIN_STEP = 24;

/** 번호 핀 원 모양(캔버스 · 스토리보드 작은 그림 · 미리보기가 같이 쓴다). 자리는 pinMarkPosition */
export const PIN_MARK_CLASS =
  'absolute flex size-5 -translate-full items-center justify-center rounded-full bg-accent text-tiny font-semibold text-text-inverse';

/** 번호 핀 하나의 자리: 붙은 요소의 왼쪽 위 모서리(캔버스 좌표)와 그 요소 안 차례(0부터) */
export interface PinPlace {
  readonly description: ScreenDescriptionView;
  readonly number: number;
  readonly x: number;
  readonly y: number;
  readonly slot: number;
}

/** 그림이 놓인 자리(화면 px): 배율을 곱한 좌표에 더한다 */
export interface PinOrigin {
  readonly x: number;
  readonly y: number;
}

const NO_OFFSET: PinOrigin = { x: 0, y: 0 };

/**
 * 요소 디스크립션마다 핀 자리(DS-1). 핀은 요소 왼쪽 위 모서리에 붙고, 한 요소에 여럿이면 위 변을 따라 오른쪽으로 놓는다.
 * 화면 디스크립션(번호 없음)과 그려지지 않은 요소의 것은 뺀다
 */
export function pinPlaces(
  nodes: readonly ScreenNodeView[],
  descriptions: readonly ScreenDescriptionView[],
): PinPlace[] {
  const boxes = absoluteBoxes(nodes);
  const slots = new Map<string, number>();
  return descriptions.flatMap((description) => {
    const box = boxes.get(description.target);
    if (description.number === null || !box) {
      return [];
    }
    const slot = slots.get(description.target) ?? 0;
    slots.set(description.target, slot + 1);
    return [
      { description, number: description.number, x: box.x, y: box.y, slot },
    ];
  });
}

/** 한 프레임 안 요소 디스크립션의 핀 자리. 좌표는 프레임 왼쪽 위 기준(스토리보드 작은 그림 · 미리보기) */
export function framePinPlaces(
  nodes: readonly ScreenNodeView[],
  descriptions: readonly ScreenDescriptionView[],
  frame: ScreenNodeView,
): PinPlace[] {
  return pinPlaces(
    nodes,
    descriptions.filter((description) => description.frame === frame.id),
  ).map((place) => ({
    ...place,
    x: place.x - frame.x,
    y: place.y - frame.y,
  }));
}

/** 핀 원의 화면 자리(오른쪽 아래 모서리 기준, PIN_MARK_CLASS가 원 크기만큼 당긴다) */
export function pinMarkPosition(
  place: PinPlace,
  scale: number,
  origin: PinOrigin = NO_OFFSET,
) {
  return {
    left: place.x * scale + origin.x - PIN_GAP + place.slot * PIN_STEP,
    top: place.y * scale + origin.y - PIN_GAP,
  };
}
