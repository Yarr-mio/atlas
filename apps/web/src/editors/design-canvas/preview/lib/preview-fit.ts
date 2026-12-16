/** 미리보기 화면 둘레 여백(px) */
export const PREVIEW_STAGE_PADDING = 48;
const SIDES = 2;
/** 화면을 키우지는 않는다(원래 크기가 최대) */
const MAX_SCALE = 1;

export interface PreviewSize {
  readonly width: number;
  readonly height: number;
}

/** 카드 프레임이 여백을 둔 무대 안에 다 들어가는 배율. 무대보다 작으면 원래 크기 */
export function fitScale(frame: PreviewSize, stage: PreviewSize): number {
  const room = (length: number) =>
    Math.max(length - PREVIEW_STAGE_PADDING * SIDES, 0);
  if (frame.width <= 0 || frame.height <= 0) {
    return MAX_SCALE;
  }
  return Math.min(
    MAX_SCALE,
    room(stage.width) / frame.width,
    room(stage.height) / frame.height,
  );
}
