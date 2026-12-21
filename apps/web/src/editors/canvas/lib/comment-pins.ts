/** 요소 상자(같은 좌표계: 캔버스 · 화면 · 무대 px) */
export interface PinBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 요소 안 상대 위치(왼쪽 위 0 ~ 오른쪽 아래 1) */
export interface PinRatio {
  x: number;
  y: number;
}

export interface PinPoint {
  x: number;
  y: number;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** 상대 위치 → 상자 좌표계의 점. 요소를 옮기거나 키우면 핀도 같은 자리에 따라간다 */
export function pinPoint(box: PinBox, ratio: PinRatio): PinPoint {
  return { x: box.x + box.width * ratio.x, y: box.y + box.height * ratio.y };
}

/** 상자 좌표계의 점 → 요소 안 상대 위치(상자 밖이면 가장자리로) */
export function pinRatio(box: PinBox, point: PinPoint): PinRatio {
  return {
    x: box.width > 0 ? clamp((point.x - box.x) / box.width) : 0,
    y: box.height > 0 ? clamp((point.y - box.y) / box.height) : 0,
  };
}

export interface PlacedPin<T> {
  pin: T;
  point: PinPoint;
}

/** 그릴 핀: 요소가 보이면 그 상자에서 자리를 셈하고, 지운 요소(상자 없음)의 핀은 숨긴다 */
export function placedPins<T extends PinRatio & { itemKey: string }>(
  pins: readonly T[],
  boxOf: (itemKey: string) => PinBox | null,
): PlacedPin<T>[] {
  return pins.flatMap((pin) => {
    const box = boxOf(pin.itemKey);
    return box ? [{ pin, point: pinPoint(box, pin) }] : [];
  });
}

/** 점이 든 맨 위 상자(뒤에 올수록 위) */
export function topBoxAt<T extends PinBox>(
  boxes: readonly T[],
  point: PinPoint,
): T | null {
  for (let index = boxes.length - 1; index >= 0; index -= 1) {
    const box = boxes[index];
    if (
      box &&
      point.x >= box.x &&
      point.x <= box.x + box.width &&
      point.y >= box.y &&
      point.y <= box.y + box.height
    ) {
      return box;
    }
  }
  return null;
}
