import { IMAGE_REGION_MAX, type ImageRegion } from '@polaris/schema';

/** 이미지 위 점(이미지 왼쪽 위 기준 %) */
export interface RegionPoint {
  readonly x: number;
  readonly y: number;
}

/** 화면 상자 크기만큼의 이미지 */
export interface RegionFrame {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** 영역 없음 = 이미지 전체 */
export const FULL_REGION: ImageRegion = {
  left: 0,
  top: 0,
  width: IMAGE_REGION_MAX,
  height: IMAGE_REGION_MAX,
};

const clampPercent = (value: number) =>
  Math.min(IMAGE_REGION_MAX, Math.max(0, value));

/** 화면 좌표 → 이미지 % 점(이미지 밖은 가장자리로) */
export function percentPoint(
  frame: RegionFrame,
  clientX: number,
  clientY: number,
): RegionPoint {
  return {
    x: clampPercent(((clientX - frame.left) / frame.width) * IMAGE_REGION_MAX),
    y: clampPercent(((clientY - frame.top) / frame.height) * IMAGE_REGION_MAX),
  };
}

/** 끈 두 점 → 영역(정수 %). 너비나 높이가 0이면(그냥 누름) null */
export function regionBetween(
  start: RegionPoint,
  end: RegionPoint,
): ImageRegion | null {
  const left = Math.round(Math.min(start.x, end.x));
  const top = Math.round(Math.min(start.y, end.y));
  const width = Math.round(Math.max(start.x, end.x)) - left;
  const height = Math.round(Math.max(start.y, end.y)) - top;
  return width > 0 && height > 0 ? { left, top, width, height } : null;
}

/** 위치 칸 → 함께 줄일 크기 칸 */
const SIZE_OF = { left: 'width', top: 'height' } as const;
/** 크기 칸 → 기준 위치 칸 */
const START_OF = { width: 'left', height: 'top' } as const;

const isStart = (key: keyof ImageRegion): key is keyof typeof SIZE_OF =>
  key in SIZE_OF;

/**
 * 칸 하나를 % 입력으로 바꾼 영역. 이미지 밖으로 나가지 않게, 왼쪽 · 위를 옮기면 너비 · 높이를 줄이고
 * 너비 · 높이는 남은 만큼까지만 둔다. 영역이 없으면 이미지 전체에서 시작한다
 */
export function withRegionField(
  region: ImageRegion | null,
  key: keyof ImageRegion,
  value: number,
): ImageRegion {
  const base = region ?? FULL_REGION;
  const next = clampPercent(value);
  if (isStart(key)) {
    const size = SIZE_OF[key];
    return {
      ...base,
      [key]: next,
      [size]: Math.min(base[size], IMAGE_REGION_MAX - next),
    };
  }
  return {
    ...base,
    [key]: Math.min(next, IMAGE_REGION_MAX - base[START_OF[key]]),
  };
}
