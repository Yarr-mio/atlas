import type { ScreenDescriptionView, ScreenNodeView } from '@polaris/doc-model';
import { absoluteBoxes } from '@/editors/design-canvas/selection';

/** 핀과 요소 모서리 사이 틈(화면 px). 핀이 선택 손잡이 · 요소 내용을 가리지 않는다 */
export const PIN_GAP = 4;
/** 한 요소의 핀 사이 거리(화면 px, 핀 지름 20 + 틈 4) */
export const PIN_STEP = 24;

/** 번호 핀 하나의 자리: 붙은 요소의 왼쪽 위 모서리(캔버스 좌표)와 그 요소 안 차례(0부터) */
export interface PinPlace {
  readonly description: ScreenDescriptionView;
  readonly number: number;
  readonly x: number;
  readonly y: number;
  readonly slot: number;
}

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
