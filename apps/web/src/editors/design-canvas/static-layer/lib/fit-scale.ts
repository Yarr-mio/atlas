const SIDES = 2;
/** 화면을 키우지는 않는다(원래 크기가 최대) */
const MAX_SCALE = 1;

export interface FitSize {
  readonly width: number;
  readonly height: number;
}

/** 프레임이 여백(padding)을 둔 상자 안에 다 들어가는 배율. 상자보다 작으면 원래 크기 */
export function fitScale(
  frame: FitSize,
  box: FitSize,
  padding: number,
): number {
  const room = (length: number) => Math.max(length - padding * SIDES, 0);
  if (frame.width <= 0 || frame.height <= 0) {
    return MAX_SCALE;
  }
  return Math.min(
    MAX_SCALE,
    room(box.width) / frame.width,
    room(box.height) / frame.height,
  );
}
